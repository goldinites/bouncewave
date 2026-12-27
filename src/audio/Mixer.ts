import { createSoftClipper, dbToGain, gainToDb } from '@/synthesis/curves';
import { clamp } from '@/shared/math';

// The master's safety: a fast compressor catches peaks, a soft clipper rounds off what slips past
const LIMITER = {
  THRESHOLD: -3, // dB
  KNEE: 0, // dB
  RATIO: 20,
  ATTACK: 0.002, // s
  RELEASE: 0.1, // s
  CEILING: 0.89, // linear, about -1 dBFS: nothing leaves the master louder
} as const;
// The music dips under a strong hit so it punches through: strength 1 is the full depth
const HIT_DUCK = {
  DEPTH: -4, // dB at full strength
  ATTACK: 0.004, // s, time constant into the dip
  HOLD: 0.08, // s the dip holds
  RELEASE: 0.07, // s, time constant back up
} as const;
// Every paddle hit carves its own place out of the music for a moment: the band the hit's click
// and body sit in dips, so the hit is heard over a song's loudest part without being louder, and
// without the whole music pumping on every hit of a long rally
const HIT_CARVE = {
  FREQUENCY: 2500, // Hz, the middle of the 1-4 kHz the hits sit in
  Q: 0.8,
  DEPTH: -5, // dB at full strength
  ATTACK: 0.003, // s, time constant into the dip
  HOLD: 0.04, // s the dip holds
  RELEASE: 0.05, // s, time constant back up
} as const;
// The breath before an Overdrive (6.2): the music drops out under its hit-stop, so the shot
// lands out of a moment's hush
const HUSH = { DEPTH: -14, ATTACK: 0.006 } as const; // dB, s (time constant)
// s, the time constant the sound comes back over once the game is shown again
const OUTPUT_RETURN = 0.04;
// Under an Overdrive the dip holds longer and comes back slowly, leaving its tail room to ring
const LONG_DUCK = { HOLD: 0.3, RELEASE: 0.4 } as const; // s
// About 0.37 s at 44.1 kHz: long enough for a level that doesn't flicker with every beat
const METER_FFT_SIZE = 16384;
// The meter hears roughly as the ear does (the K-weighting of LUFS): the deep lows count less,
// the presence range a little more, so a song's 808 tail doesn't read as loudness
export const K_WEIGHTING = { LOW_CUT: 38, SHELF_FREQUENCY: 1681, SHELF_GAIN: 4 } as const;
const SILENCE_DB = -96;
// The listening stand's phone speaker (5.9): one small speaker plays the sum in mono, nothing
// below its cut (docs/AUDIO.md, "Микс": ~150 Hz) and little of the top; a rough guide for a mix
// heard on a laptop, never the phone itself
const PHONE_SPEAKER = {
  LOW_CUT: 150, // Hz, two filters deep: a speaker that small has no low end at all
  HIGH_CUT: 9000, // Hz
  Q: 0.7,
} as const;

/** How loud the master is: over the meter's last window, and its loudest sample there. */
export interface MasterLevels {
  rms: number; // dBFS
  peak: number; // dBFS
}

/**
 * The master: every sound of the game ends here — music, action sounds and menu sounds each on
 * its own bus — and leaves through a limiter that keeps the sum from ever clipping, however many
 * sounds pile up.
 *
 * ```
 * music → hitCarve → hitDuck ─┐
 * sfx ────────────────────────┼─ sum → limiter → clipper ─┬─ wide ──────────────────────┬─ output → destination
 * menu ───────────────────────┘                          └─ phone (mono, band-limited) ┘
 *                                                        └─ K-weighting → meter
 * ```
 */
export class Mixer {
  public readonly context: AudioContext;
  public readonly music: GainNode;
  public readonly sfx: GainNode;
  public readonly menu: GainNode;
  private readonly hitDuck: GainNode;
  private readonly hitCarve: BiquadFilterNode;
  private readonly meter: AnalyserNode;
  /** The full output, and the phone speaker's stand-in; one of the two is open. */
  private readonly wide: GainNode;
  private readonly phone: GainNode;
  /** The very last gain before the speakers: shut at once when the game is hidden (`silence`). */
  private readonly output: GainNode;
  private meterData: Float32Array<ArrayBuffer> | null = null;

  constructor(context: AudioContext, destination: AudioNode = context.destination) {
    this.context = context;
    const ac = context;

    this.music = ac.createGain();
    this.sfx = ac.createGain();
    this.menu = ac.createGain();
    this.hitDuck = ac.createGain();
    this.hitCarve = ac.createBiquadFilter();
    this.hitCarve.type = 'peaking';
    this.hitCarve.frequency.value = HIT_CARVE.FREQUENCY;
    this.hitCarve.Q.value = HIT_CARVE.Q;
    this.hitCarve.gain.value = 0;
    this.meter = ac.createAnalyser();
    this.meter.fftSize = METER_FFT_SIZE;

    const sum = ac.createGain();
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.THRESHOLD;
    limiter.knee.value = LIMITER.KNEE;
    limiter.ratio.value = LIMITER.RATIO;
    limiter.attack.value = LIMITER.ATTACK;
    limiter.release.value = LIMITER.RELEASE;
    const clipper = createSoftClipper(ac, LIMITER.CEILING);

    this.music.connect(this.hitCarve);
    this.hitCarve.connect(this.hitDuck);
    this.hitDuck.connect(sum);
    this.sfx.connect(sum);
    this.menu.connect(sum);
    sum.connect(limiter);
    limiter.connect(clipper.input);
    this.output = ac.createGain();
    this.output.connect(destination);
    this.wide = ac.createGain();
    clipper.output.connect(this.wide);
    this.wide.connect(this.output);
    this.phone = this.buildPhoneSpeaker(ac, clipper.output, this.output);

    const lowCut = ac.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = K_WEIGHTING.LOW_CUT;
    lowCut.Q.value = 0.5;
    const presence = ac.createBiquadFilter();
    presence.type = 'highshelf';
    presence.frequency.value = K_WEIGHTING.SHELF_FREQUENCY;
    presence.gain.value = K_WEIGHTING.SHELF_GAIN;
    clipper.output.connect(lowCut);
    lowCut.connect(presence);
    presence.connect(this.meter);
  }

  /**
   * A strong hit: the music dips for a moment under it, deeper the stronger, `strength` in [0, 1];
   * `isLong` for one with a tail to ring out, held and released slowly.
   */
  public duckMusic(strength: number, isLong = false): void {
    const { HOLD, RELEASE } = isLong ? LONG_DUCK : HIT_DUCK;
    const now = this.context.currentTime;
    const level = dbToGain(HIT_DUCK.DEPTH * clamp(strength, 0, 1));
    try {
      const gain = this.hitDuck.gain;
      // A dip already running is cut short where it stands, so a new one never waits for it
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(level, now, HIT_DUCK.ATTACK);
      gain.setTargetAtTime(1, now + HOLD, RELEASE);
    } catch {
      // Play on undipped rather than break audio
    }
  }

  /**
   * The music drops out at once, deep, until the next dip (a power shot's) takes over from it; back
   * by itself after `duration` s should none come.
   */
  public hush(duration: number): void {
    const now = this.context.currentTime;
    try {
      const gain = this.hitDuck.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(dbToGain(HUSH.DEPTH), now, HUSH.ATTACK);
      gain.setTargetAtTime(1, now + duration, HIT_DUCK.RELEASE);
    } catch {
      // Play on unhushed rather than break audio
    }
  }

  /**
   * Shuts everything off at once, or opens it again over a moment. Hidden (the app put away or
   * closed), the game stops its audio clock; but what was already on its way to the speakers, the
   * echo's and the reverb's tails with it, could still be heard as it went, a stray burst of the
   * game. Shut first, nothing is left to be heard.
   */
  public silence(isSilent: boolean): void {
    const now = this.context.currentTime;
    try {
      const gain = this.output.gain;
      gain.cancelScheduledValues(now);
      if (isSilent) gain.setValueAtTime(0, now);
      else gain.setTargetAtTime(1, now, OUTPUT_RETURN);
    } catch {
      // Left as it is rather than break audio
    }
  }

  /**
   * A paddle hit: the band it sits in dips out of the music for a moment, deeper the stronger the
   * hit, `strength` in [0, 1].
   */
  public carveForHit(strength: number): void {
    const now = this.context.currentTime;
    try {
      const gain = this.hitCarve.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(HIT_CARVE.DEPTH * clamp(strength, 0, 1), now, HIT_CARVE.ATTACK);
      gain.setTargetAtTime(0, now + HIT_CARVE.HOLD, HIT_CARVE.RELEASE);
    } catch {
      // Play on uncarved rather than break audio
    }
  }

  /** The phone speaker's stand-in: the sum in mono, band-limited, silent until switched on. */
  private buildPhoneSpeaker(ac: AudioContext, from: AudioNode, to: AudioNode): GainNode {
    const mono = ac.createGain();
    mono.channelCount = 1;
    mono.channelCountMode = 'explicit';
    mono.channelInterpretation = 'speakers';
    const filters = (['highpass', 'highpass', 'lowpass'] as const).map((type) => {
      const filter = ac.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = type === 'lowpass' ? PHONE_SPEAKER.HIGH_CUT : PHONE_SPEAKER.LOW_CUT;
      filter.Q.value = PHONE_SPEAKER.Q;
      return filter;
    });
    const out = ac.createGain();
    out.gain.value = 0;
    from.connect(mono);
    const chain: AudioNode[] = [mono, ...filters, out];
    chain.slice(1).forEach((node, i) => chain[i].connect(node));
    out.connect(to);
    return out;
  }

  /** The listening stand hears the game through a phone's speaker, or as it is. */
  public setPhoneSpeaker(isOn: boolean): void {
    const now = this.context.currentTime;
    this.wide.gain.setTargetAtTime(isOn ? 0 : 1, now, 0.02);
    this.phone.gain.setTargetAtTime(isOn ? 1 : 0, now, 0.02);
  }

  /** The master's level now, K-weighted, for the listening stand. */
  public getLevels(): MasterLevels {
    this.meterData ??= new Float32Array(this.meter.fftSize);
    const data = this.meterData;
    this.meter.getFloatTimeDomainData(data);
    let sum = 0;
    let peak = 0;
    for (const sample of data) {
      sum += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    const toDb = (gain: number) => Math.max(SILENCE_DB, gainToDb(gain));
    return { rms: toDb(Math.sqrt(sum / data.length)), peak: toDb(peak) };
  }
}
