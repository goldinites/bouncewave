import { BackdropBall, Background, BackgroundFrame } from '@/scenes/Background';
import { FallingParticles } from '@/scenes/effects/FallingParticles';
import { Mist } from '@/scenes/effects/Mist';
import { BeatSequence, lightLevel } from '@/scenes/composition/SceneAnimation';
import { Ripples } from '@/scenes/effects/Water';
import { GlowSprite, SceneLighting } from '@/scenes/effects/SceneLighting';
import { SceneLayers } from '@/scenes/SceneLayers';
import { OnsenSlope } from '@/render/backgrounds/quick/onsen/OnsenSlope';
import { OnsenBathers } from '@/render/backgrounds/quick/onsen/OnsenBathers';
import { OnsenLeague, RAFT } from '@/render/backgrounds/quick/onsen/OnsenLeague';
import { paintSky, paintForest } from '@/render/backgrounds/quick/onsen/OnsenMountains';
import { paintBank, paintFront } from '@/render/backgrounds/quick/onsen/OnsenHotel';
import { clamp, TWO_PI } from '@/shared/math';
import { Plan, makePlan } from '@/render/backgrounds/quick/onsen/OnsenPlan';
import {
  MARGIN,
  DEPTH,
  PAL,
  SIGN_FONT,
  SIGN_TEXT,
  SIGN_LETTERS,
  SIDES,
  NEON_GLOW,
} from '@/render/backgrounds/quick/onsen/OnsenStyle';
/*
 * The onsen resort of the 80s at night (7.1, the night valley):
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

// The view drifts slowly on its own and leans toward the ball, px of the frame
const VIEW = { DRIFT: 12, DRIFT_RATE: 0.11, LEAN: 14, EASE: 3 } as const; // px, rad/s, px, 1/s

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
  count: 12,
  fall: [0.07, 0.13],
  size: [3, 9],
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
  opacity: 0.16,
  hotOpacity: 0.14,
  fogCount: 23,
  fogOpacity: 0.23,
  fogHeat: 0.08,
  fogPulse: 0.06,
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
 * The onsen resort of the 80s at night: the hotel's neon over a steaming spring, macaques in it
 * watching the ball, a gondola across the stars.
 */
export class OnsenBackground implements Background {
  public readonly scene = 'onsen';
  public readonly overlayTint = 0.2;

  protected readonly composition = {
    sky: { depth: DEPTH.SKY, still: PLANES.sky, animate: this.animateSky.bind(this) },
    forest: { depth: DEPTH.FOREST, still: PLANES.forest, animate: this.animateForest.bind(this) },
    bank: { depth: DEPTH.BANK, still: PLANES.bank, animate: this.animateBank.bind(this) },
    fog: { depth: DEPTH.BANK, animate: this.animateFog.bind(this) },
    bathers: { depth: DEPTH.BATHERS, animate: this.animateBathers.bind(this) },
    steam: { depth: DEPTH.STEAM, animate: this.animateSteam.bind(this) },
    front: { depth: DEPTH.FRONT, still: PLANES.front, animate: this.animateFront.bind(this) },
    flakes: { depth: DEPTH.FLAKES, animate: this.animateFlakes.bind(this) },
    tint: { depth: 0, animate: this.animateTint.bind(this) },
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
    );
    this.layerOffset = this.layers.offset.bind(this.layers);
    this.snowFar = new FallingParticles(
      SNOW_FAR,
      (ctx, x, y, size) => ctx.fillRect(x, y, size, size),
      random,
    );
    this.snowNear = new FallingParticles(
      SNOW_NEAR,
      (ctx, x, y, size) => this.lighting.stamp(ctx, this.glows.flake, x, y, size, 0.5, false),
      random,
    );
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
      fog: this.mist.fogCount,
    };
  }
  private readonly lighting = new SceneLighting((size) => `800 ${size}px ${SIGN_FONT}`, NEON_GLOW);
  private readonly ripples = new Ripples(RIPPLES);
  private clock = 0;
  private flash = 0;
  private readonly league = new OnsenLeague();
  private readonly glows = {
    amber: this.lighting.glow('255, 176, 84', 0.9),
    pink: this.lighting.glow('255, 79, 168', 0.9),
    cyan: this.lighting.glow('63, 240, 255', 0.9),
    steam: this.lighting.glow('200, 180, 240', 1),
    flake: this.lighting.glow('230, 232, 248', 0.9),
  };

  private readonly bathers = new OnsenBathers(this.league, this.lighting, this.glows.pink);
  private readonly rhythm = new BeatSequence(BEAT);
  private readonly slope = new OnsenSlope(this.lighting, this.glows);
  private readonly reduced =
    typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
  public triggerDrop(): void {
    this.bathers.react(true);
    this.flash = 1;
  }
  public onGoal(): void {
    this.bathers.react(false);
  }
  public resume(seconds: number): void {
    this.bathers.resume(seconds);
    this.advanceClock(seconds, null);
    this.rhythm.resume();
  }
  public advance(dt: number, pulse: number, heat: number, ball: BackdropBall = null): void {
    this.bathers.advance(dt);
    if (this.rhythm.sample(this.reduced?.matches ? 0 : pulse)) this.onBeat();

    this.snowFar.advance(dt, heat);
    this.snowNear.advance(dt, heat);
    this.mist.advance(dt, heat);
    this.advanceClock(dt, ball, heat);
  }

  private advanceClock(dt: number, ball: BackdropBall, heat = 0): void {
    this.clock += dt;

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
    const heat = Math.max(climax, celebration);
    const lights = LIGHT_INTENSITY_FLOOR + (1 - LIGHT_INTENSITY_FLOOR) * laserIntensity;
    const neon = clamp(0.6 + pulse * 0.35 + heat * 0.25 + this.flash * 0.6, 0, 1.4);
    this.layers.render({ ...frame, heat, lights, neon });
  }

  private animateSky(frame: ResortFrame, plan: Plan, sky: number) {
    this.slope.drawSky(frame, plan, sky, this.clock, this.rhythm.beat);
  }
  private animateForest(frame: ResortFrame, plan: Plan, forest: number) {
    this.slope.drawForest(frame, plan, forest, frame.lights, this.snowFar);
  }
  private animateBank({ ctx, time, lights, heat, neon }: ResortFrame, plan: Plan, b: number): void {
    const { bank, hotel, door } = plan;
    const scale = this.layers.scale;
    for (const [x, y] of plan.glows)
      this.lighting.stamp(ctx, this.glows.amber, b + x, y, 14, 0.18 * lights, true);
    const hall = plan.hall;
    this.league.hall(ctx, b + hall.x, hall.y, hall.w, hall.h, this.clock);
    const signX = b + hotel.x + hotel.w * 0.39;
    const signY = hotel.y + 14;
    ctx.fillStyle = PAL.CYAN;
    ctx.beginPath();
    ctx.arc(signX + 21, hotel.y - 26 - 4 * Math.abs(Math.sin(this.clock * 2)), 1.9, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#301936';
    ctx.lineWidth = 1.7;
    for (const side of SIDES) {
      ctx.beginPath();
      const open = heat > 0.65 || (side === 1 && this.clock % 7 > 6.56);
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
      neon,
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
    this.renderWater(ctx, plan, b, time, neon, lights);
  }

  private animateFog({ ctx, time, heat, pulse }: ResortFrame, plan: Plan, b: number): void {
    this.mist.fog(ctx, {
      time,
      heat,
      pulse,
      color: this.glows.steam,
      left: b + MARGIN,
      width: plan.width,
      top: plan.bank + 22,
      edgeDrop: plan.height * 0.09,
    });
  }

  private animateBathers(
    { ctx, time, pulse, neon, isRotated, lights }: ResortFrame,
    plan: Plan,
    bathers: number,
  ): void {
    const { width: W, height: H } = plan;
    const ballX = this.layers.focusX,
      ballY = this.layers.focusY;
    this.bathers.draw(ctx, plan, bathers, time, pulse, neon, ballX, ballY);
    this.league.draw(
      ctx,
      bathers + MARGIN + W / 2,
      H * plan.bathers[1].y,
      isRotated ? RAFT.PORTRAIT_SCALE : 1,
      this.clock,
      this.bathers.diving,
      lights,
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
      scale: plan.isPortrait ? 0.85 : 1,
      clearCenter: width / 2,
      clearRadius: width * 0.17,
      light: {
        x: this.layers.offset(DEPTH.BANK) + hotel.x + hotel.w * 0.39,
        radius: 160,
        color: this.glows.pink,
        strength: neon * 0.8,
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
      const level = 0.3 + 0.7 * spectrum.getBarLevel(k, 5, time) * (0.5 + pulse * 0.5);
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
    this.snowNear.render(ctx, plan, flakes, time);
  }

  private animateTint({ ctx, heat }: ResortFrame, plan: Plan): void {
    const { width: W, height: H } = plan;

    if (this.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.flash * 0.12;
      ctx.fillStyle = PAL.PINK;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    // The heat warms the whole night pink
    if (heat > 0.01) {
      ctx.globalAlpha = heat * 0.108;
      ctx.fillStyle = '#d43072';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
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
    reflection.render(ctx, this.layers.cached(PLANES.bank), b, time);
    const neonA = Math.min(1, neon);
    reflection.streak(ctx, b + hotel.x + hotel.w / 2, H, 24, PAL.PINK, 0.45 * neonA, 60, time);
    reflection.streak(
      ctx,
      b + hotel.x + hotel.w + 2 + plan.signCell / 2,
      H,
      10,
      PAL.CYAN,
      0.3 * neonA,
      18,
      time,
    );
    reflection.streak(ctx, b + door.x + door.w / 2, H, 24, PAL.WINDOW_WARM, 0.3 * lights, 16, time);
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
    return this.league.blades.cacheBytes + this.layers.cacheBytes + this.lighting.cacheBytes;
  }

  public releaseCache(): void {
    this.layers.releaseCache();
  }

  private releaseSprites(): void {
    this.league.blades.releaseCache();
    this.lighting.releaseCache();
    this.bathers.releaseCache();
  }

  public prepareNext(ctx: CanvasRenderingContext2D, portrait: boolean): void {
    this.layers.prepare(ctx, portrait, 1);
  }
}
