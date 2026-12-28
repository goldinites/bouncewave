import type { CachedPlane } from '@/scenes/SceneLayers';
import { TWO_PI } from '@/shared/math';

interface ReflectionOptions {
  line: number; // y of the waterline in plane coordinates
  height: number; // px of the source above the waterline
  slices: number;
  gap: number; // px from the waterline to the first strip
  compression: number;
  left(y: number): number;
  right: number;
  opacity: number;
  fade: number; // opacity lost per strip
  wobble: { rate: number; phase: number; amplitude: number; growth: number }; // rad/s, rad per strip, px, px per strip
}

/** A plan owns only strip geometry. Always sample the current plane after a turn or cache eviction. */
export class WaterReflection {
  private readonly strips;
  constructor(private readonly options: ReflectionOptions) {
    const { line, height, slices, gap, compression, left, wobble, opacity, fade } = options;
    this.strips = Array.from({ length: slices }, (_, i) => {
      const y = line + gap + i * (height / slices) * compression;
      return {
        y,
        left: left(y),
        alpha: Math.max(0, opacity - i * fade),
        phase: i * wobble.phase,
        amplitude: wobble.amplitude + i * wobble.growth,
      };
    });
  }

  render(
    ctx: CanvasRenderingContext2D,
    source: CachedPlane | null | undefined,
    offset: number,
    time: number,
    strength = 1,
  ): void {
    if (!source) return;
    const { scale, canvas, top } = source;
    const { line, height, slices, right, wobble } = this.options;
    const rows = Math.round((height / slices) * scale);
    if (rows < 1) return;
    const edge = Math.round(right * scale);
    const bottom = Math.round((line - top) * scale);
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < this.strips.length; i++) {
      const strip = this.strips[i];
      const left = Math.round(strip.left * scale);
      const width = edge - left;
      if (width <= 0) continue;
      const dx = Math.sin(time * wobble.rate + strip.phase) * strip.amplitude * strength;
      ctx.globalAlpha = strip.alpha;
      ctx.drawImage(
        canvas,
        left,
        bottom - (i + 1) * rows,
        width,
        rows,
        Math.round((offset + dx) * scale + left) / scale,
        Math.round(strip.y * scale) / scale,
        width / scale,
        rows / scale,
      );
    }
    ctx.globalAlpha = alpha;
  }

  /** A light breaks up into short strokes as its reflection approaches the viewer. */
  streak(
    ctx: CanvasRenderingContext2D,
    x: number,
    bottom: number,
    gap: number,
    color: string,
    alpha: number,
    width: number,
    time: number,
    layers = 2,
  ): void {
    const { line } = this.options;
    ctx.save();
    ctx.fillStyle = color;
    // Thin the same moving strokes in place so the reflection never changes phase.
    for (let y = line + gap, i = 0; y < bottom; y += 4, i++) {
      const weight = i % 2 ? Math.max(0, layers - 1) : i % 4 ? Math.min(1, layers) : 1;
      if (!weight) continue;
      const k = (y - line) / (bottom - line);
      const w =
        width *
        (0.6 + k) *
        (0.52 + 0.37 * Math.sin(y * 0.5 + time * 3) + 0.11 * Math.sin(y * 11.4));
      ctx.globalAlpha = alpha * (1 - k * 0.7) * weight;
      ctx.fillRect(x - w / 2 + Math.sin(y * 0.3 + time * 2) * 3, y, w, 1.6);
    }
    ctx.restore();
  }
}

export interface RippleSource {
  x: number;
  y: number;
  radius: number;
  depth: number;
}

interface RippleOptions {
  count: number;
  life: number; // seconds
  color: string;
  opacity: number;
  spread: number; // px added to the horizontal radius over a lifetime
  height: number; // initial vertical radius in px
  rise: number; // px added to the vertical radius over a lifetime
}

/** Keep source indices across orientation changes and resolve their positions at draw time. */
export class Ripples {
  private readonly rings;
  private next = 0;
  constructor(private readonly options: RippleOptions) {
    this.rings = Array.from({ length: options.count }, () => ({ source: 0, age: options.life }));
  }

  emit(source: number): void {
    const ring = this.rings[this.next];
    this.next = (this.next + 1) % this.rings.length;
    ring.source = source;
    ring.age = 0;
  }

  advance(dt: number): void {
    for (const ring of this.rings) ring.age += dt;
  }

  render(
    ctx: CanvasRenderingContext2D,
    sources: readonly RippleSource[],
    offset: (depth: number) => number,
  ): void {
    const { life, color, opacity, spread, height, rise } = this.options;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (const ring of this.rings) {
      if (ring.age >= life) continue;
      const source = sources[ring.source];
      if (!source) continue;
      const k = ring.age / life;
      ctx.globalAlpha = opacity * (1 - k);
      ctx.beginPath();
      ctx.ellipse(
        offset(source.depth) + source.x,
        source.y,
        source.radius + k * spread,
        height + k * rise,
        0,
        0,
        TWO_PI,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}
