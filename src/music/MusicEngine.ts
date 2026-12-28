import { Arrangement, BASS_LOW } from '@/music/playback/Arrangement';
import { Conductor, WHOLE_FORM } from '@/music/playback/Conductor';
import { Harmony, HarmonyTimeline } from '@/music/composition/HarmonyTimeline';
import { Instruments } from '@/music/instruments/Instruments';
import {
  getTargetIntensity,
  getWantedTier,
  INITIAL_MUSIC_STATE,
  MusicState,
  followClimax,
  stepIntensity,
} from '@/music/playback/intensity';
import { MusicGraph } from '@/music/mix/MusicGraph';
import { soundsFor, unneeded, VoiceOverrides } from '@/music/instruments/palette';
import { DEFAULT_ROOM } from '@/music/mix/rooms';
import { finaleSting, FinaleSting } from '@/music/playback/sting';
import { SampleBank } from '@/synthesis/SampleBank';
import {
  chordAt,
  LeadVoice,
  MusicLayer,
  MusicPlace,
  partLevel,
  Section,
  Song,
  STEPS_PER_BAR,
  Tier,
} from '@/music/composition/score';
import { StepScheduler } from '@/music/playback/StepScheduler';
import { placeAbove } from '@/music/composition/theory';
import { GameState } from '@/match/GameState';
import { clamp } from '@/shared/math';
import { SceneId } from '@/shared/scenes';

const HARMONY_HISTORY = 8; // scheduled chord changes kept to find what is audible now
const TAPE_STOP_DURATION = 1.1; // s for the music to grind to a halt on defeat
// The finales' stings (sting.ts): a defeat's hook grinds to a halt this far in, whatever the tempo,
// so it is heard as the hook and is over with the finale; a win's last chord rings for a beat
// before the music goes on (a bar's ring-out was a second of silence in the render)
const STING = { LOSS_STOP_AT: 0.9, RING_STEPS: 4 } as const; // s, steps

const START_DELAY = 0.1; // s before the first step

// The conductor decides the next bar halfway through the current one, in time for a fill
const PLAN_STEP = 8;
const ECHO_STEPS = 3; // lead echo time, in steps
const TONE_FILTER: Record<GameState, number> = { paused: 450, menu: 2800, play: 16000 };
// dB the song playing sinks by under the channel surf's static, before the match's song cuts in
const CUT_DIP = 9;

/** A finale's sting being played: its sections, and where in them the music is. */
interface StingPlay {
  kind: FinaleSting;
  song: Song;
  sections: Section[];
  /** Steps played so far, the ring-out after its last section included. */
  step: number;
  /** Audio-clock time it started, for a defeat's tape stop. */
  startedAt: number | null;
}

/** A song that plays behind any backdrop, at random: what the music opens with. */
function pickSharedSong(songs: readonly Song[]): number {
  const shared = songs.flatMap((song, i) => (song.scene === undefined && !song.sketch ? [i] : []));
  return shared[Math.floor(Math.random() * shared.length)] ?? 0;
}

/**
 * Where the music is, for the listening stand: the song, its section and bar (from 0), and the
 * step of the song's form (from 0, -1 off the form) of how many.
 */
export interface MusicPosition {
  songId: string;
  part: string;
  bar: number;
  step: number;
  steps: number;
  /** How many times the section has played before in the song: 0 the first time. */
  pass: number;
}

/**
 * Procedural synthwave soundtrack. The game pushes its state in with `setState` every frame;
 * a look-ahead scheduler turns that into intensity, lets the conductor pick the section that
 * fits, and plays the arrangement step by step. Each song keeps its own tempo throughout.
 * The match's moments (the deciding point, overtime, the climax, Reflex's warp, the finale's
 * sting) shape it too (docs/AUDIO.md, "Музыка в матче").
 */
export class MusicEngine {
  private graph: MusicGraph | null = null;
  /** Who hears every section start, with the audio-clock time it sounds at. */
  private readonly sectionListeners = new Set<(time: number, song: Song) => void>();
  private instruments: Instruments | null = null;
  private arrangement: Arrangement | null = null;
  private isGlideOn = true;
  private overrides: VoiceOverrides = {};
  private samples = new SampleBank();
  private readonly harmony = new HarmonyTimeline(HARMONY_HISTORY);

  private state: MusicState = INITIAL_MUSIC_STATE;
  private intensity = 0.3;
  /** The game's climax build-up, as last pushed in. */
  private gameClimaxLevel = 0;
  /** The music's own climax level: follows the game's, but dies away more slowly. */
  private climaxLevel = 0;
  private isDropPending = false;
  private isTapeStopped = false;
  /** The deciding point's tension in [0, 1], as last pushed in: the arrangement thins with it. */
  private dramaLevel = 0;
  /** A finale's sting, from its first step until the music goes on after it. */
  private sting: StingPlay | null = null;
  /** Whether the game has let the sting go (`recover`): the music goes on once it has played. */
  private isStingReleased = false;

  /**
   * Audio-clock time the song change waiting comes in, off the bar grid (`openMatch`); null if
   * none is waiting.
   */
  private cutAt: number | null = null;
  /** Whether a match's song is on its intro, until the ball is in play. */
  private isOpening = false;

  private currentStep = 0;
  /** The step the bars are counted from: a sting starts its own, and the music after it too. */
  private barStart = 0;
  private readonly conductor: Conductor;
  private scheduler: StepScheduler | null = null;
  // The listening stand's overrides (src/debug/audio/SoundStand.ts); null lets the game lead
  private readonly mutedLayers = new Set<MusicLayer>();
  private pinnedIntensity: number | null = null;
  private pinnedClimax: number | null = null;
  private pinnedDrama: number | null = null;
  private pinnedOvertime: boolean | null = null;

  constructor(private readonly songs: readonly Song[]) {
    if (!songs.length) throw new Error('MusicEngine requires at least one song.');
    this.conductor = new Conductor(songs, pickSharedSong(songs));
  }

  /**
   * Builds the audio graph and starts the scheduler; safe to call more than once.
   * @param output where the music goes: the mixer's music bus
   * @param samples the rendered instruments; until one is ready its live synth plays
   * @param clock 'manual' for an offline render: the renderer calls `tick` as its clock advances
   */
  public init(
    audioContext: AudioContext,
    output: AudioNode = audioContext.destination,
    samples: SampleBank = this.samples,
    clock: 'timer' | 'manual' = 'timer',
  ): void {
    if (this.graph) return;

    const graph = new MusicGraph(audioContext, output);
    this.samples = samples;
    this.instruments = new Instruments(graph, samples);
    const arrangement = new Arrangement(this.instruments, graph, this.mutedLayers);
    arrangement.isGlideOn = this.isGlideOn;
    arrangement.overrides = this.overrides;
    this.arrangement = arrangement;
    this.graph = graph;
    this.prepare(this.conductor.song);

    this.scheduler = new StepScheduler(
      audioContext,
      {
        playStep: (time) => this.playStep(time, graph, arrangement),
        // During a tape stop no new notes are scheduled; the clock resyncs on recover. An
        // offline render is suspended whenever it ticks, so its state says nothing
        canRun: () =>
          (clock === 'manual' || audioContext.state === 'running') && !this.isTapeStopped,
        hasTimer: clock === 'timer',
      },
      START_DELAY,
    );
  }

  /** Schedules the steps due now: an offline render's clock, in place of the timer. */
  public tick(): void {
    this.scheduler?.tick();
  }

  /** Latest game state; read by the scheduler on its next tick. */
  public setState(state: MusicState): void {
    this.state = state;
  }

  /**
   * The deciding point's tension in [0, 1]: the music thins to its kick and bass under the
   * heartbeat (0 = the full arrangement).
   */
  public setDramaLevel(level: number): void {
    this.dramaLevel = clamp(this.pinnedDrama ?? level, 0, 1);
    this.graph?.setDramaLevel(this.dramaLevel);
  }

  /**
   * Rally climax build-up in [0, 1], already eased by the game: extra layers fade in with it
   * and intensity rises toward full. The game moves it slowly, so this is the riser. When it
   * falls, the music lets the climax die away more slowly than the screen (followClimax).
   */
  public setClimaxLevel(level: number): void {
    this.gameClimaxLevel = clamp(level, 0, 1);
    if (this.gameClimaxLevel === 0) {
      this.isDropPending = false;
    }
  }

  /** Cuts the climax at once, with no fade (new match, back to the menu, end of a match). */
  public resetClimax(): void {
    this.gameClimaxLevel = 0;
    this.climaxLevel = 0;
    this.isDropPending = false;
  }

  /** The build-up has peaked: hit the drop on the next step. */
  public triggerDrop(): void {
    this.isDropPending = true;
  }

  /** The music sags like a held tape for `duration` seconds, then catches up (Reflex). */
  public holdTape(duration: number): void {
    this.graph?.holdTape(duration);
  }

  /**
   * The match is decided: from the next step the song playing plays its sting (sting.ts) in
   * place of its form — a win's hook rings out on the screen after the match, a defeat's grinds
   * to a halt in a tape stop. The music goes on after it once `recover` lets it.
   */
  public playFinale(kind: FinaleSting): void {
    const { song } = this.conductor;
    this.sting = { kind, song, sections: finaleSting(song, kind), step: 0, startedAt: null };
    this.isStingReleased = false;
  }

  /**
   * The finale is over: a defeat's stopped tape runs again, and the music goes on — after a win's
   * sting has played out, or at once.
   */
  public recover(): void {
    this.graph?.recover();
    this.isTapeStopped = false;
    this.isStingReleased = true;
    if (this.sting?.kind === 'loss') this.endSting();
  }

  /** A new match: whatever is left of a sting gives way to the music at once. */
  public cutFinale(): void {
    if (this.sting) this.recover();
    this.endSting();
  }

  /** Whether a finale's sting is playing or ringing out. */
  public get isPlayingFinale(): boolean {
    return this.sting !== null;
  }

  /** The music goes on from a bar line, the conductor deciding afresh where. */
  private endSting(): void {
    if (!this.sting) return;
    this.sting = null;
    this.barStart = this.currentStep;
    this.conductor.plan(this.wantedTier());
  }

  /** Whether the music is heard now: the synthwave mix running, and not muted. */
  public get isHeard(): boolean {
    return this.graph !== null && !this.state.isMuted;
  }

  /**
   * Another backdrop came up: move on to another song at the next phrase boundary, the
   * backdrop's own one first if it has one.
   */
  public enterScene(scene: SceneId): void {
    const isChanging = this.conductor.enterScene(scene);
    // Before the first step there is nothing to finish: start the backdrop's music right away
    if (isChanging && this.currentStep === 0) this.skipSong();
  }

  /**
   * The game went to a place with music of its own (the menus, the tutorial), or left it for the
   * backdrop's (null): its song comes in at the next bar line.
   */
  public enterPlace(place: MusicPlace | null): void {
    const isChanging = this.conductor.enterPlace(place);
    // Before the first step there is nothing to finish: start the place's music right away
    if (isChanging && this.currentStep === 0) this.skipSong();
  }

  /**
   * A match starts: the song it brings in (`enterScene`, `enterPlace`) comes in `delay` s from
   * now, off the bar grid — as the channel surf's picture appears — while the song playing sinks
   * under the static, still muffled. It opens on its intro, which gives way to the song's groove
   * at a phrase boundary once the ball is in play (docs/AUDIO.md, "Музыка в матче"). Nothing
   * changes if the song plays on (a match played again).
   */
  public openMatch(delay: number): void {
    if (!this.graph || this.currentStep === 0 || !this.conductor.awaitCut()) return;
    this.cutAt = this.graph.context.currentTime + Math.max(0, delay);
    this.isOpening = true;
    this.prepare(this.conductor.upcomingSong);
  }

  /** The chord the match's song opens on while it waits to cut in; else the one sounding now. */
  public getUpcomingHarmony(): Harmony | null {
    const chord = this.conductor.cutChord;
    if (!chord) return this.getHarmony();
    return { root: placeAbove(chord.root, BASS_LOW), chord: chord.triad };
  }

  /**
   * The listening stand holds the music to a song and, if `part` names one of its sections, to
   * that section, or with `WHOLE_FORM` to its whole form in order from step `fromStep` of it, from
   * the next bar line; the music then sounds as in a match even behind the
   * menus. Null song lets the game lead again.
   * @returns false if there is no such song or section (nothing changes)
   */
  public audition(songId: string | null, part: string | null = null, fromStep = 0): boolean {
    const { conductor } = this;
    if (songId === null) {
      conductor.pinTo(null);
      return true;
    }
    const songIndex = this.songs.findIndex((song) => song.id === songId);
    if (songIndex < 0) return false;
    const sectionIndex =
      part === null || part === WHOLE_FORM
        ? part
        : this.songs[songIndex].sections.findIndex((s) => s.name === part);
    if (sectionIndex === -1) return false;
    conductor.pinTo(songIndex, sectionIndex, this.wantedTier(), fromStep);
    // Before the first step there is nothing to finish: start the song right away
    if (this.currentStep === 0) conductor.advance();
    return true;
  }

  /** The listening stand plays every lead on another voice, null for the songs' own. */
  public setLeadVoice(voice: LeadVoice | null): void {
    this.setOverrides({ ...this.overrides, lead: voice ?? undefined });
  }

  /**
   * The listening stand's swaps — another lead, bass, pad or kit on every song — rendered first
   * if they aren't, the live synths standing in meanwhile.
   */
  public setOverrides(overrides: VoiceOverrides): void {
    this.overrides = overrides;
    if (this.arrangement) this.arrangement.overrides = overrides;
    this.prepare(this.conductor.song);
  }

  /**
   * Renders the sounds beyond the core palette a song plays (music/instruments/palette.ts), and its
   * room, ahead of it: called while it waits its turn, so they are ready by its first bar. A sound already
   * rendered is skipped.
   */
  private prepare(song: Song): void {
    if (!this.graph) return;
    // What neither the song playing nor this one plays is freed first
    this.samples.release(unneeded([this.conductor.song, song], this.overrides));
    const { pitched, oneShots } = soundsFor(song, this.overrides);
    const rate = this.graph.context.sampleRate;
    void this.samples.renderPitched(rate, pitched);
    void this.samples.render(rate, oneShots);
    this.graph.prepareRoom(song.room ?? DEFAULT_ROOM);
  }

  /** The listening stand switches the lead's portamento off and on, to compare. */
  public setGlide(isOn: boolean): void {
    this.isGlideOn = isOn;
    if (this.arrangement) this.arrangement.isGlideOn = isOn;
  }

  /** The listening stand silences a part of the arrangement, or brings it back. */
  public setLayerMuted(layer: MusicLayer, isMuted: boolean): void {
    if (isMuted) this.mutedLayers.add(layer);
    else this.mutedLayers.delete(layer);
  }

  /** The listening stand holds intensity, in [0, 1], where it says; null lets the game move it. */
  public pinIntensity(level: number | null): void {
    this.pinnedIntensity = level === null ? null : clamp(level, 0, 1);
  }

  /** The listening stand holds the climax build-up, in [0, 1]; null lets the game move it. */
  public pinClimax(level: number | null): void {
    this.pinnedClimax = level === null ? null : clamp(level, 0, 1);
  }

  /** The listening stand holds the deciding point's tension, in [0, 1]; null lets the game. */
  public pinDrama(level: number | null): void {
    this.pinnedDrama = level === null ? null : clamp(level, 0, 1);
    this.setDramaLevel(this.pinnedDrama ?? 0);
  }

  /** The listening stand holds the rally in overtime, or out of it; null lets the game. */
  public pinOvertime(isOvertime: boolean | null): void {
    this.pinnedOvertime = isOvertime;
  }

  /** Where the music is now. */
  public getPosition(): MusicPosition {
    const { conductor } = this;
    return {
      songId: conductor.song.id,
      part: conductor.section.name,
      bar: conductor.bar,
      ...conductor.formStep,
      pass: conductor.pass,
    };
  }

  /** Another song, at random, from the next bar line. */
  public skipSong(): void {
    // The listening stand holds the song; skipping away would undo it
    if (this.conductor.isPinned) return;
    const { conductor } = this;
    conductor.skip(this.wantedTier());
    // Before the first step there is nothing to finish: start the new song right away
    if (this.currentStep === 0) conductor.advance();
  }

  /** Title of the song playing, or of the one it is about to change into. */
  public getSongTitle(): string {
    return this.conductor.upcomingSong.title;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.graph?.analyser ?? null;
  }

  /** The chord that is sounding right now; null before the music has started. */
  /**
   * How hot the music is now, 0-1: the intensity the conductor climbs to the peak by, smoothed
   * over a second or two — what the action sounds grow louder with.
   */
  public getHeat(): number {
    return this.pinnedIntensity ?? this.intensity;
  }

  public getHarmony(): Harmony | null {
    return this.graph ? this.harmony.at(this.graph.context.currentTime) : null;
  }

  /**
   * Hears every section start, the song's first bar of it and every time it comes round, at the
   * audio-clock time it sounds (scheduled ahead, so a little before then). Muted, the music still
   * walks its form and the starts still come; before the audio is unlocked there are none.
   * @returns a function that stops it
   */
  public onSectionStart(listener: (time: number, song: Song) => void): () => void {
    this.sectionListeners.add(listener);
    return () => this.sectionListeners.delete(listener);
  }

  /** How hard the music's beat is landing now, in [0, 1]; null before the music has a graph. */
  public getBeat(): number | null {
    return this.graph ? this.graph.beatAt(this.graph.context.currentTime) : null;
  }

  /** The audio clock's time now; null before the music has a graph. */
  public get audioTime(): number | null {
    return this.graph?.context.currentTime ?? null;
  }

  public dispose(): void {
    this.sectionListeners.clear();
    this.scheduler?.dispose();
    this.scheduler = null;
    this.graph?.dispose();
  }

  /** The kind of section the game calls for now. */
  private wantedTier(): Tier {
    // A match's song keeps to its intro until the ball is in play
    if (this.isOpening) return 'calm';
    return getWantedTier(
      this.gameState,
      this.intensity,
      this.climaxLevel,
      this.conductor.section.tier,
    );
  }

  /** The game's state as the music hears it: an audition sounds as in a match behind the menus. */
  private get gameState(): GameState {
    const { gameState } = this.state;
    return this.conductor.isPinned && gameState === 'menu' ? 'play' : gameState;
  }

  /** Plays the step at `time`. @returns its length in seconds */
  private playStep(time: number, graph: MusicGraph, arrangement: Arrangement): number {
    const { isMuted } = this.state;
    const { gameState } = this;
    graph.setMuted(isMuted);

    const target = getTargetIntensity({ ...this.state, gameState }, this.intensity);
    this.intensity =
      this.pinnedIntensity ?? stepIntensity(this.intensity, target, this.climaxLevel, gameState);

    if (this.sting) return this.playStingStep(time, graph, arrangement, this.sting);

    const { conductor } = this;
    const isCutWaiting = this.cutAt !== null && time < this.cutAt;
    const isCut = this.cutAt !== null && !isCutWaiting;
    if (isCut) {
      // The picture is in: the match's song from its first bar, the bars counted from here
      this.cutAt = null;
      conductor.cut();
      this.barStart = this.currentStep;
    }
    // The ball is in play: the intro gives way to the groove at its next phrase boundary
    if (this.isOpening && !isCutWaiting && gameState === 'play' && this.state.serveTime <= 0) {
      this.isOpening = false;
    }
    const stepInBar = (this.currentStep - this.barStart) % STEPS_PER_BAR;
    if (stepInBar === 0 && this.currentStep > 0 && !isCut) conductor.advance();
    if (stepInBar === PLAN_STEP) {
      conductor.plan(this.wantedTier());
      // The song the next bar plays gets its extra leads rendered now, if it needs any
      this.prepare(conductor.upcomingSong);
    }

    const { song, section, bar } = conductor;
    const stepDuration = 60 / song.bpm / 4;
    if (stepInBar === 0 && bar === 0) {
      for (const listener of this.sectionListeners) {
        try {
          listener(time, song);
        } catch (error) {
          // One listener failing leaves the music, and the others, playing on
          console.error(error);
        }
      }
    }
    const chord = chordAt(section, bar * STEPS_PER_BAR + stepInBar);

    // Remember chord changes (even while muted) so hits can be tuned to the audible chord
    if (stepInBar % PLAN_STEP === 0 || this.harmony.isEmpty) {
      this.harmony.push(time, { root: placeAbove(chord.root, BASS_LOW), chord: chord.triad });
    }

    if (this.isDropPending) {
      this.isDropPending = false;
      if (!isMuted) {
        arrangement.playDrop(time, chord, stepDuration, conductor.song.transitions);
      }
    }

    // Waiting for the cut, the song playing stays as muffled as the menus' and sinks
    graph.setToneFilter(TONE_FILTER[isCutWaiting ? 'menu' : gameState], time);
    graph.setSongLevel((song.level ?? 0) - (isCutWaiting ? CUT_DIP : 0), time);
    graph.setPartLevel(partLevel(section), time);
    graph.setPartMix(section.mix ?? {}, time);
    graph.setSongSpace(song.room ?? DEFAULT_ROOM, song.pump ?? 1, time);
    graph.setBassGrit(song.grit ?? 0, time);
    graph.setEchoTime(stepDuration * ECHO_STEPS, time);

    if (!isMuted) {
      arrangement.playStep({
        time,
        stepDuration,
        song,
        section,
        bar,
        stepInBar,
        isLastBar: conductor.isLastBar,
        nextBarChord: conductor.nextBarChord,
        previousTier: conductor.cameFrom,
        pass: conductor.pass,
        intensity: this.intensity,
        climaxLevel: this.climaxLevel,
        dramaLevel: this.dramaLevel,
        isOvertime: this.pinnedOvertime ?? (this.state.isOvertime && gameState === 'play'),
        difficulty: this.state.difficulty,
      });
    }

    this.climaxLevel =
      this.pinnedClimax ?? followClimax(this.climaxLevel, this.gameClimaxLevel, stepDuration);
    this.currentStep++;
    return stepDuration;
  }

  /**
   * Plays the step at `time` of a finale's sting, in place of the song's form, which waits where
   * it was. @returns its length in seconds
   */
  private playStingStep(
    time: number,
    graph: MusicGraph,
    arrangement: Arrangement,
    sting: StingPlay,
  ): number {
    const { song, sections, kind } = sting;
    const stepDuration = 60 / song.bpm / 4;
    sting.startedAt ??= time;
    let at = sting.step++;
    this.currentStep++;

    const index = sections.findIndex((section) => {
      if (at < section.bars * STEPS_PER_BAR) return true;
      at -= section.bars * STEPS_PER_BAR;
      return false;
    });
    if (index < 0) {
      // Ringing out: the music goes on once the game has let it, and the last chord has rung
      if (this.isStingReleased && at >= STING.RING_STEPS) this.endSting();
      return stepDuration;
    }

    const section = sections[index];
    const bar = Math.floor(at / STEPS_PER_BAR);
    const stepInBar = at % STEPS_PER_BAR;
    const chord = chordAt(section, at);
    if (stepInBar % PLAN_STEP === 0 || this.harmony.isEmpty) {
      this.harmony.push(time, { root: placeAbove(chord.root, BASS_LOW), chord: chord.triad });
    }

    // At full brightness, whatever screen the result comes up on
    graph.setToneFilter(TONE_FILTER.play, time);
    graph.setSongLevel(song.level ?? 0, time);
    graph.setPartLevel(partLevel(section), time);
    graph.setPartMix(section.mix ?? {}, time);
    graph.setSongSpace(song.room ?? DEFAULT_ROOM, song.pump ?? 1, time);
    graph.setBassGrit(song.grit ?? 0, time);
    graph.setEchoTime(stepDuration * ECHO_STEPS, time);

    if (kind === 'loss' && !this.isTapeStopped && time - sting.startedAt >= STING.LOSS_STOP_AT) {
      // Steps already scheduled play into the stop and bend down with it
      if (graph.tapeStop(TAPE_STOP_DURATION, time)) this.isTapeStopped = true;
    }

    const next = sections[index + 1];
    const isLastBar = bar === section.bars - 1 && next !== undefined;
    if (!this.state.isMuted) {
      arrangement.playStep({
        time,
        stepDuration,
        song,
        section,
        bar,
        stepInBar,
        isLastBar,
        nextBarChord: next ? next.chords[0] : chord,
        previousTier: 'high',
        pass: 0,
        // A win in full voice; a defeat as hot as the match was
        intensity: kind === 'loss' ? this.intensity : 1,
        climaxLevel: 0,
        difficulty: this.state.difficulty,
      });
    }
    return stepDuration;
  }
}
