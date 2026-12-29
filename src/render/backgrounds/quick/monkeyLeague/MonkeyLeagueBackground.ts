import { MonkeyLeagueHeat, smooth } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueHeat';
import { MonkeyLeagueWeather } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueWeather';
import { BackdropBall, Background, BackgroundFrame } from '@/scenes/Background';
import { FallingParticles } from '@/scenes/effects/FallingParticles';
import { Mist } from '@/scenes/effects/Mist';
import { BeatSequence, lightLevel } from '@/scenes/composition/SceneAnimation';
import { Ripples } from '@/scenes/effects/Water';
import { GlowSprite, SceneLighting } from '@/scenes/effects/SceneLighting';
import { SceneLayers } from '@/scenes/SceneLayers';
import { MonkeyLeagueSlope } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueSlope';
import { MonkeyLeagueBathers } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueBathers';
import { MonkeyLeagueMatch, RAFT } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueMatch';
import {
  paintSky,
  paintForest,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueMountains';
import { paintBank, paintFront } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueHotel';
import { clamp, TWO_PI } from '@/shared/math';
import { Plan, makePlan } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import {
  MARGIN,
  DEPTH,
  PAL,
  SIGN_FONT,
  SIGN_TEXT,
  SIGN_LETTERS,
  SIDES,
  NEON_GLOW,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueStyle';
/*
 * The hot spring resort of the 80s at night (7.1, the night valley):
 * stars, ridges in haze, a gondola cable across the sky, ski-run lights down the slope, chalets
 * among snowy cedars; on the left Hotel Saru with a neon macaque in its snowy gable and a
 * cyan vertical one on its corner; the hot spring in front hosts a miniature match.
 *
 * Drawn in planes that drift apart as the view leans toward the ball: the sky, the forest, the
 * bank (hotel, boulders, water), the bathers and the steam, the cedar decks. The still planes are
 * painted once into canvases of their own, at the layer's resolution, and copied each frame.
 */
// How far laserIntensity (full behind the menus, low during play) may dim the lights: a floor,
// so the resort never goes dark, only calmer during play
const LIGHT_INTENSITY_FLOOR = 0.6;
const BACKDROP_FPS = 30;

// The view drifts slowly on its own and leans toward the ball, px of the frame
const VIEW = { DRIFT: 4, DRIFT_RATE: 0.11, LEAN: 2.5, EASE: 1.6 } as const; // px, rad/s, px, 1/s

const SNOW_FAR = {
  count: 48,
  fall: [0.02, 0.045],
  size: [0.7, 1.5],
  wind: 0,
  heatGain: 0,
  top: -0.02,
  bottom: 1,
  shift: 0,
  sway: { amplitude: 4, rate: 0.8, phase: 20 },
} as const;
const SNOW_NEAR = {
  count: 35,
  fall: [0.055, 0.09],
  size: [0.7, 1.2],
  wind: -0.006,
  heatGain: 0.4,
  top: -0.05,
  bottom: 1.05,
  // A golden-ratio offset avoids repeating the same paths across the foreground.
  shift: 0.618,
  sway: { amplitude: 10, rate: 1.1, phase: 9 },
} as const;
const STEAM = {
  count: 18,
  rise: 0.09, // fraction of the vertical span per second
  sway: 14, // px
  opacity: 0.14,
  hotOpacity: 0.064,
  fogCount: 23,
  fogOpacity: 0.11,
  fogHeat: 0,
  fogPulse: 0,
} as const;

const LIGHTS = {
  LETTERS: [1, 0.8, 0.8],
  CANOPY: [1, 0.35, 0.35],
} as const;
const RIPPLES = {
  count: 8,
  life: 1.6,
  color: PAL.SNOW_LIGHT,
  opacity: 0.35,
  spread: 30,
  height: 2,
  rise: 6,
} as const;
const FLASH_FADE = 0.8; // 1/s
// A beat as the warehouse hears it: the pulse jumping high from low
const BEAT = { ON: 0.8, OFF: 0.5 } as const;
const WATER_DASH = [6, 4];
const NO_DASH: number[] = [];
const PLANES = {
  sky: { paint: paintSky, rows: (p: Plan) => [0, p.forestBase] },
  forest: { paint: paintForest, rows: (p: Plan) => [p.height * 0.095, p.bank] },
  bank: { paint: paintBank, rows: (p: Plan) => [p.hotel.y - 62, p.height] },
  front: { paint: paintFront, rows: (p: Plan) => [p.vend.y - 8, p.height] },
} as const;
interface ResortFrame extends BackgroundFrame {
  heat: number;
  lights: number;
  neon: number;
}

/**
 * The hot spring resort of the 80s at night: the hotel's neon over a steaming spring, macaques in it
 * watching the ball, a gondola across the stars.
 */
export class MonkeyLeagueBackground implements Background {
  public readonly scene = 'monkeyLeague';
  public readonly overlayTint = 0.25;
  public readonly adaptiveDetail = true;
  public readonly steadyTint = true;
  private readonly weather = new MonkeyLeagueWeather();
  private readonly stage = new MonkeyLeagueHeat();
  private readonly distant = { ...SNOW_FAR, wind: 0, heatGain: 0.65 };
  private readonly close = { ...SNOW_NEAR, wind: 0 };

  protected readonly composition = {
    sky: { depth: DEPTH.SKY, still: PLANES.sky, animate: this.animateSky.bind(this) },
    forest: { depth: DEPTH.FOREST, still: PLANES.forest, animate: this.animateForest.bind(this) },
    bank: { depth: DEPTH.BANK, still: PLANES.bank, animate: this.animateBank.bind(this) },
    fog: { depth: DEPTH.BANK, animate: this.animateFog.bind(this) },
    bathers: { depth: DEPTH.BATHERS, animate: this.animateBathers.bind(this) },
    steam: { depth: DEPTH.STEAM, animate: this.animateSteam.bind(this) },
    front: { depth: DEPTH.FRONT, still: PLANES.front, animate: this.animateFront.bind(this) },
    flakes: { depth: DEPTH.FLAKES, animate: this.animateFlakes.bind(this) },
  };
  // Keep the full set of cached planes when a preview changes the drawing order or visibility.
  protected readonly visibleLayers = Object.values(this.composition);

  protected readonly layers: SceneLayers<Plan, ResortFrame>;
  private readonly layerOffset: SceneLayers<Plan, ResortFrame>['offset'];
  private readonly snowFar: FallingParticles;
  private readonly snowNear: FallingParticles;
  private readonly mist: Mist<GlowSprite>;
  constructor(random: () => number = Math.random) {
    this.layers = new SceneLayers<Plan, ResortFrame>(
      (portrait) => makePlan(portrait, random),
      VIEW,
      this.visibleLayers,
      {
        prepare: (scale) => this.league.blades.prepare(scale),
        release: () => this.releaseSprites(),
      },
      { through: this.composition.fog, fps: BACKDROP_FPS },
    );
    this.layerOffset = this.layers.offset.bind(this.layers);
    this.snowFar = new FallingParticles(
      this.distant,
      (ctx, x, y, size) => {
        ctx.fillRect(x, y, size, size);
        const d = this.stage.gust;
        if (d > 0.15) {
          ctx.strokeStyle = '#c7d9e475';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 2.5 * d, y - d);
          ctx.stroke();
        }
      },
      random,
    );
    this.snowNear = new FallingParticles(this.close, this.flake.bind(this), random);
    this.mist = new Mist<GlowSprite>(
      {
        ...STEAM,
        fogColor: (u) =>
          u < 0.29 ? this.glows.pink : u > 0.7 ? this.glows.cyan : this.glows.steam,
        stamp: this.lighting.stamp.bind(this.lighting),
      },
      random,
    );
  }
  /** Count simulated particles, including faint ones that may skip a draw call. */
  protected get particleCounts() {
    return {
      forest: this.snowFar.count,
      flakes: this.snowNear.count,
      steam: this.mist.steamCount,
      fog: this.mist.fogCount + this.weather.vapourCount,
    };
  }
  private readonly lighting = new SceneLighting((size) => `800 ${size}px ${SIGN_FONT}`, NEON_GLOW);
  private readonly ripples = new Ripples(RIPPLES);
  private clock = 0;
  private flash = 0;
  private readonly league = new MonkeyLeagueMatch();
  private readonly glows = {
    amber: this.lighting.glow('255, 176, 84', 0.9),
    pink: this.lighting.glow('255, 79, 168', 0.9),
    cyan: this.lighting.glow('63, 240, 255', 0.9),
    steam: this.lighting.glow('200, 180, 240', 1),
  };

  private readonly bathers = new MonkeyLeagueBathers(this.league, this.lighting, this.glows.pink);
  private readonly rhythm = new BeatSequence(BEAT);
  private readonly slope = new MonkeyLeagueSlope(this.lighting, this.glows);
  private readonly reduced =
    typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
  public triggerDrop(): void {
    this.layers.invalidateBackdrop();
    this.bathers.react(true);
    this.flash = 1;
  }
  public onGoal(): void {
    this.layers.invalidateBackdrop();
    this.bathers.react(false);
  }
  public resume(seconds: number): void {
    this.layers.invalidateBackdrop();
    this.bathers.resume(seconds);
    this.stage.sample(0, !!this.reduced?.matches);
    this.advanceClock(seconds, null);
    this.rhythm.resume();
  }
  public advance(dt: number, pulse: number, heat: number, ball: BackdropBall = null): void {
    const reduced = !!this.reduced?.matches;
    this.stage.sample(heat, reduced);
    this.distant.wind = -0.082 * this.stage.gust;
    this.close.wind = -0.225 * this.stage.gust;
    this.bathers.advance(dt, reduced ? 1 : 1 + 0.45 * this.stage.drive + 0.44 * this.stage.peak);
    if (this.rhythm.sample(this.reduced?.matches ? 0 : pulse)) this.onBeat();

    this.snowFar.advance(dt, heat);
    this.snowNear.advance(dt, heat);
    this.mist.advance(dt, heat);
    this.advanceClock(dt, ball, heat);
  }

  private advanceClock(dt: number, ball: BackdropBall, heat = 0): void {
    this.clock += dt;
    if (!this.reduced?.matches) this.stage.advance(dt);

    if (!this.reduced?.matches) this.slope.advance(dt, heat);
    this.ripples.advance(dt);
    this.flash = Math.max(0, this.flash - dt * FLASH_FADE);

    this.layers.advance(dt, ball);
  }

  /** On a beat: the spout drips a ring every other beat, and one bather in turn stirs the water. */
  private onBeat(): void {
    if (this.rhythm.beat % 2 === 0) this.ripples.emit(0);
    this.ripples.emit(1 + (this.rhythm.beat % this.layers.landscape.bathers.length));
  }

  public render(frame: BackgroundFrame): void {
    if (this.reduced?.matches) frame = { ...frame, pulse: 0 };
    const { pulse, climax, celebration, laserIntensity } = frame;
    const heat = Math.max(climax, celebration, this.flash);
    this.stage.setDetail(frame.detailReduction ?? 0);
    this.stage.sample(heat, !!this.reduced?.matches);
    const lights = LIGHT_INTENSITY_FLOOR + (1 - LIGHT_INTENSITY_FLOOR) * laserIntensity;
    const neon = clamp(0.6 + pulse * 0.098 + this.flash * 0.12, 0, 1.4);
    this.layers.render({ ...frame, pulse: pulse * 0.28, heat, lights, neon });
  }

  private animateSky(frame: ResortFrame, plan: Plan, sky: number) {
    this.weather.night(frame.ctx, plan, sky, this.stage, this.layers.cached(PLANES.sky));
    this.slope.drawSky(frame, plan, sky, this.stage.travel, this.rhythm.beat);
    this.slope.chase(frame.ctx, plan, sky, this.stage);
  }
  private animateForest(frame: ResortFrame, plan: Plan, forest: number) {
    this.slope.drawForest(frame, plan, forest, frame.lights, this.snowFar);
  }
  private animateBank({ ctx, lights, neon }: ResortFrame, plan: Plan, b: number): void {
    const { bank, hotel, door } = plan;
    const scale = this.layers.scale;
    if (this.stage.fine > 0)
      for (const [x, y] of plan.glows)
        this.lighting.stamp(
          ctx,
          this.glows.amber,
          b + x,
          y,
          14,
          0.18 * lights * this.stage.fine,
          true,
        );
    const hall = plan.hall;
    this.league.hall(ctx, b + hall.x, hall.y, hall.w, hall.h, this.stage.indoor);
    const signX = b + hotel.x + hotel.w * 0.39;
    const signY = hotel.y + 14;
    ctx.fillStyle = PAL.CYAN;
    ctx.beginPath();
    ctx.arc(signX + 21, hotel.y - 26 - 4 * Math.abs(Math.sin(this.stage.sign * 2)), 1.9, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#301936';
    ctx.lineWidth = 1.7;
    for (const side of SIDES) {
      ctx.beginPath();
      const open = side === 1 && this.stage.sign % 7 > 6.56;
      ctx.arc(signX + side * 6, hotel.y - 13, open ? 1.5 : 2.8, open ? 0 : Math.PI, TWO_PI);
      if (open) {
        ctx.fillStyle = '#301936';
        ctx.fill();
      } else ctx.stroke();
    }
    this.lighting.neonText(
      ctx,
      0,
      SIGN_TEXT,
      signX,
      signY,
      plan.isPortrait ? 17 : 19,
      PAL.PINK,
      this.glows.pink,
      neon * (1 - this.stage.build),
      scale,
    );
    this.lighting.neonText(
      ctx,
      4,
      SIGN_TEXT,
      signX,
      signY,
      plan.isPortrait ? 17 : 19,
      '#83ebd2',
      this.glows.cyan,
      neon * this.stage.build,
      scale,
    );
    const vx = b + hotel.x + hotel.w + 2;
    const vy = hotel.y + 62;
    const cell = plan.signCell;
    for (let k = 0; k < SIGN_LETTERS.length; k++) {
      const a = neon * lightLevel(LIGHTS.LETTERS, this.rhythm.beat, SIGN_LETTERS.length - k);
      this.lighting.neonText(
        ctx,
        1 + k,
        SIGN_LETTERS[k],
        vx + cell / 2,
        vy + cell * k + cell / 2,
        cell * 0.78,
        PAL.CYAN,
        this.glows.cyan,
        a,
        scale,
      );
    }
    // Bulbs round the entrance's canopy, chasing on the beat
    ctx.fillStyle = '#ffe0a0';
    for (let k = 0; k < 9; k++) {
      const x = b + door.x - 12 + (k / 8) * (door.w + 24);
      const level = lightLevel(LIGHTS.CANOPY, this.rhythm.beat, k);
      ctx.globalAlpha = level;
      ctx.beginPath();
      ctx.arc(x, bank - 32, 1.6, 0, TWO_PI);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (level === 1) this.lighting.stamp(ctx, this.glows.amber, x, bank - 32, 7, 0.6, true);
    }
    this.renderWater(ctx, plan, b, this.stage.water, neon, lights);
    this.league.audience(ctx, plan, b, this.stage);
  }

  private animateFog({ ctx, time, heat, pulse }: ResortFrame, plan: Plan, b: number): void {
    this.weather.pool(ctx, plan, b, this.stage);
    this.mist.fog(ctx, {
      time,
      heat,
      pulse,
      color: this.glows.steam,
      left: b + MARGIN,
      width: plan.width,
      top: plan.bank + 22,
      edgeDrop: plan.height * 0.09,
      wispAlpha: this.stage.fine,
    });
  }

  private animateBathers(
    { ctx, time, pulse, neon, isRotated }: ResortFrame,
    plan: Plan,
    bathers: number,
  ): void {
    const { width: W, height: H } = plan;
    const ballX = this.layers.focusX,
      ballY = this.layers.focusY;
    this.bathers.draw(ctx, plan, bathers, time, pulse, neon, ballX, ballY, this.stage);
    this.league.draw(
      ctx,
      bathers + MARGIN + W / 2,
      H * plan.bathers[1].y,
      isRotated ? RAFT.PORTRAIT_SCALE : 1,
      this.clock,
      this.bathers.diving,
    );
  }

  private animateSteam({ ctx, time, heat, neon }: ResortFrame, plan: Plan, steam: number): void {
    const { width, height, planeWidth, bank, hotel } = plan;
    this.mist.steam(ctx, {
      time,
      heat,
      color: this.glows.steam,
      left: steam,
      width: planeWidth,
      bottom: height + 20,
      travel: height - bank + height * 0.2,
      scale: 0.87 * (plan.isPortrait ? 0.85 : 1),
      clearCenter: width / 2,
      clearRadius: width * 0.26,
      light: {
        x: this.layers.offset(DEPTH.BANK) + hotel.x + hotel.w * 0.39,
        radius: 160,
        color: this.glows.pink,
        strength: neon * 0.44,
      },
    });
  }

  private animateFront(
    { ctx, time, pulse, spectrum, lights }: ResortFrame,
    plan: Plan,
    front: number,
  ): void {
    const { boom, vend } = plan;

    ctx.fillStyle = '#3a3a46';
    ctx.beginPath();
    for (const side of SIDES) {
      const cx = front + boom.x + side * 22;
      ctx.moveTo(cx + 6 + pulse * 1.8, boom.y - 7);
      ctx.arc(cx, boom.y - 7, 6 + pulse * 1.8, 0, TWO_PI);
    }
    ctx.fill();
    ctx.fillStyle = '#0c0c12';
    ctx.beginPath();
    for (const side of SIDES) {
      const cx = front + boom.x + side * 22;
      ctx.moveTo(cx + 2.2, boom.y - 7);
      ctx.arc(cx, boom.y - 7, 2.2, 0, TWO_PI);
    }
    ctx.fill();
    // Its level meter, from the music's spectrum
    for (let k = 0; k < 5; k++) {
      const { drive, peak } = this.stage;
      const meter = Math.min(
        1,
        spectrum.getBarLevel(k, 5, time) +
          drive * (0.32 + 0.22 * Math.sin(time * 6 + k * 2) + pulse) +
          0.28 * peak,
      );
      const level = 0.3 + 0.7 * meter * (0.5 + pulse * (0.625 + 1.16 * drive));
      ctx.fillStyle = k < 3 ? '#3aff8a' : '#ff4a4a';
      ctx.fillRect(front + boom.x - 8 + k * 3.4, boom.y + 1, 2.4, -level * 6);
    }
    this.lighting.stamp(
      ctx,
      this.glows.cyan,
      front + vend.x + vend.w / 2,
      vend.y + vend.h * 0.35,
      70,
      0.22 + lights * 0.1,
      true,
    );
  }

  private animateFlakes({ ctx, time }: ResortFrame, plan: Plan, flakes: number): void {
    this.snowWidth = plan.width;
    this.snowHeight = plan.height;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c1e3ff';
    this.snowNear.render(ctx, plan, flakes, time);
    ctx.restore();
  }
  private snowWidth = 1;
  private snowHeight = 1;
  private flake(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
    const s = this.stage;
    if (!s.drive) return;
    const edge = Math.max(
      smooth(0.19, 0.42, Math.abs(x / this.snowWidth - 0.5)),
      1 - smooth(0.26, 0.52, y / this.snowHeight),
    );
    if (!edge) return;
    g.globalAlpha = edge * s.drive * (0.32 + 0.34 * Math.sin(size * 41 + s.time * 1.7) ** 2);
    g.lineWidth = size * 1.35;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + size * 4 * s.gust, y - size);
    g.stroke();
  }
  /** The bank mirrored in the water in wavering slices, the lights' streaks, rings, the spout. */
  private renderWater(
    ctx: CanvasRenderingContext2D,
    plan: Plan,
    b: number,
    time: number,
    neon: number,
    lights: number,
  ): void {
    const { height: H, bank, hotel, door, spout, reflection } = plan;
    reflection.render(ctx, this.layers.cached(PLANES.bank), b, time, 1 + 0.75 * this.stage.drive);
    const neonA = Math.min(1, neon);
    const detail = this.stage.fine + this.stage.secondary;
    reflection.streak(
      ctx,
      b + hotel.x + hotel.w / 2,
      H,
      24,
      PAL.PINK,
      0.45 * neonA,
      60,
      time,
      detail,
    );
    reflection.streak(
      ctx,
      b + hotel.x + hotel.w + 2 + plan.signCell / 2,
      H,
      10,
      PAL.CYAN,
      0.3 * neonA,
      18,
      time,
      detail,
    );
    reflection.streak(
      ctx,
      b + door.x + door.w / 2,
      H,
      24,
      PAL.WINDOW_WARM,
      0.3 * lights,
      16,
      time,
      detail,
    );
    this.ripples.render(ctx, plan.rippleSources, this.layerOffset);

    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#e0f0ff';
    ctx.lineWidth = 2.4;
    ctx.setLineDash(WATER_DASH);
    ctx.lineDashOffset = -this.clock * 60;
    ctx.beginPath();
    ctx.moveTo(b + spout.x - 4, spout.y);
    ctx.quadraticCurveTo(b + spout.x - 14, spout.y + 4, b + spout.x - 16, bank + 16);
    ctx.stroke();
    ctx.setLineDash(NO_DASH);
    ctx.globalAlpha = 1;
  }

  public get cacheBytes(): number {
    return (
      this.weather.cacheBytes +
      this.league.blades.cacheBytes +
      this.layers.cacheBytes +
      this.lighting.cacheBytes
    );
  }

  public releaseCache(): void {
    this.layers.releaseCache();
  }

  private releaseSprites(): void {
    this.weather.release();
    this.league.blades.releaseCache();
    this.lighting.releaseCache();
    this.bathers.releaseCache();
  }

  public prepareNext(ctx: CanvasRenderingContext2D, portrait: boolean, cacheScale?: number): void {
    this.weather.prepare(this.layers.prepare(ctx, portrait, 1, cacheScale));
  }
}
