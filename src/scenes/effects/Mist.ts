import { TWO_PI } from '@/shared/math';

const WISPS = { EVERY: 3, COUNT: 7 } as const;

interface MistOptions<T> {
  count: number;
  rise: number; // fraction of the vertical span per second
  sway: number; // px
  opacity: number;
  hotOpacity: number;
  fogCount: number;
  fogOpacity: number;
  fogHeat: number;
  fogPulse: number;
  fogColor(share: number): T;
  stamp(
    ctx: CanvasRenderingContext2D,
    color: T,
    x: number,
    y: number,
    radius: number,
    alpha: number,
    additive: boolean,
    aspect?: number,
  ): void;
}

interface Region<T> {
  color: T;
  left: number;
  width: number;
  time: number;
  heat: number;
}

interface Fog<T> extends Region<T> {
  top: number;
  edgeDrop: number;
  wispAlpha?: number;
  pulse: number;
}

interface Steam<T> extends Region<T> {
  bottom: number;
  travel: number;
  scale: number;
  clearCenter: number;
  clearRadius: number;
  light?: { x: number; radius: number; color: T; strength: number };
}

/** The scene supplies its own cached soft sprites and places both passes independently in depth. */
export class Mist<T> {
  private readonly puffs;

  constructor(
    private readonly options: MistOptions<T>,
    random: () => number = Math.random,
  ) {
    this.puffs = Array.from({ length: options.count }, () => ({
      x: random(),
      y: random(),
      size: 0.5 + random(),
      rise: 0.4 + random() * 0.6,
      phase: random() * TWO_PI,
    }));
  }

  get steamCount() {
    return this.puffs.length;
  }
  get fogCount() {
    return this.options.fogCount + Math.ceil(this.options.fogCount / WISPS.EVERY) * WISPS.COUNT;
  }

  advance(dt: number, heat: number) {
    for (const p of this.puffs) {
      p.y += dt * this.options.rise * p.rise * (1 + heat * 1.4);
      if (p.y > 1) {
        // Recycle at a different horizontal position without consuming more randomness.
        const laps = Math.floor(p.y);
        p.y -= laps;
        p.x = (p.x + 0.618 * laps) % 1;
      }
    }
  }

  fog(ctx: CanvasRenderingContext2D, region: Fog<T>) {
    this.draw(ctx, region, this.drawFog);
  }

  steam(ctx: CanvasRenderingContext2D, region: Steam<T>) {
    this.draw(ctx, region, this.drawSteam);
  }

  // The gradients are already soft. Skip filtering only for this pass so lettering and
  // silhouettes drawn afterwards keep their normal sampling, even if a sprite fails.
  private draw<R>(
    ctx: CanvasRenderingContext2D,
    region: R,
    paint: (ctx: CanvasRenderingContext2D, region: R) => void,
  ) {
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    try {
      paint.call(this, ctx, region);
    } finally {
      ctx.imageSmoothingEnabled = smooth;
    }
  }

  private drawFog(
    ctx: CanvasRenderingContext2D,
    { time, heat, pulse, left, top, width, edgeDrop, color, wispAlpha = 1 }: Fog<T>,
  ) {
    const { stamp, fogOpacity, fogHeat, fogPulse } = this.options;
    const alpha = fogOpacity + fogHeat * heat + fogPulse * pulse;
    // The overlapping bands share the same drift so the wisps stay attached.
    for (let i = 0; i < this.options.fogCount; i++) {
      const u = (i + 0.5) / this.options.fogCount;
      const x = left + u * width + Math.sin(time * 0.49 + i * 1.7) * 16;
      const y = top + Math.sin(time * 0.73 + i) * 7 + edgeDrop * Math.pow(Math.abs(u - 0.5) * 2, 3);
      const hue = this.options.fogColor(u);
      const w = 62 + 17 * Math.cos(i * 13 + time * 0.56);
      stamp(ctx, hue, x, y, w, alpha * (0.5 + Math.abs(u - 0.5)), true, 0.39);
      stamp(ctx, color, x + 9, y - 14, w * 0.83, 0.21, false, 0.23);
      if (wispAlpha > 0 && i % WISPS.EVERY === 0) {
        // Narrow wisps peel off the fog bank before dispersing above it.
        for (let j = 0; j < WISPS.COUNT; j++) {
          const phase = (time * 0.21 + i * 0.23 + j * 0.037) % 1;
          const dx = Math.sin(phase * 8 + i) * 9 + phase * 14;
          stamp(
            ctx,
            color,
            x + dx,
            y - phase * 74,
            6 + phase * 19,
            0.145 * (1 - phase) * wispAlpha,
            false,
            1.52,
          );
        }
      }
    }
  }

  private drawSteam(ctx: CanvasRenderingContext2D, region: Steam<T>) {
    const {
      time,
      heat,
      left,
      width,
      bottom,
      travel,
      clearCenter,
      clearRadius,
      scale,
      color,
      light,
    } = region;
    const { sway, opacity, hotOpacity, stamp } = this.options;
    for (const p of this.puffs) {
      const x = left + p.x * width + Math.sin(time * 0.5 + p.phase) * sway;
      const y = bottom - p.y * travel;
      const radius = (40 + p.size * 46) * scale;
      const centre = 1 - 0.85 * Math.exp(-(((x - clearCenter) / clearRadius) ** 2));
      const a = (opacity + heat * hotOpacity) * Math.sin(p.y * Math.PI) * centre;
      stamp(ctx, color, x, y, radius, a, false);
      if (light) {
        const proximity = Math.exp(-(((x - light.x) / light.radius) ** 2));
        if (proximity > 0.1)
          stamp(ctx, light.color, x, y, 40 + p.size * 30, a * proximity * light.strength, true);
      }
    }
  }
}
