import type { SceneLayout } from '@/scenes/SceneLayers';

interface FallOptions {
  count: number;
  fall: readonly [number, number]; // plane heights per second
  size: readonly [number, number]; // px
  wind: number; // plane widths per second
  heatGain: number; // extra share of fall speed at full climax
  top: number; // vertical fractions on re-entry and exit
  bottom: number;
  shift: number; // plane widths between successive passes
  sway: { amplitude: number; rate: number; phase: number }; // px, rad/s, rad per plane width
}

type DrawParticle = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => void;

/** One depth plane. Keep positions relative to its dimensions so turning the court
 * preserves the same particles. Only construction consumes the scene's random stream. */
export class FallingParticles {
  private readonly particles;

  constructor(
    private readonly options: FallOptions,
    private readonly draw: DrawParticle,
    random: () => number = Math.random,
  ) {
    const { count, fall, size } = options;
    this.particles = Array.from({ length: count }, () => ({
      x: random(),
      y: random(),
      fall: fall[0] + random() * (fall[1] - fall[0]),
      size: size[0] + random() * (size[1] - size[0]),
    }));
  }

  get count() {
    return this.particles.length;
  }

  advance(dt: number, heat: number): void {
    const { wind, heatGain, top, bottom, shift } = this.options;
    const span = bottom - top;
    const speed = 1 + heat * heatGain;
    for (const p of this.particles) {
      p.y += p.fall * dt * speed;
      p.x += dt * wind;
      if (p.y > bottom) {
        // Recycle in place even when a long frame spans several passes.
        const passes = Math.ceil((p.y - bottom) / span);
        p.y -= passes * span;
        p.x += passes * shift;
      }
      if (p.x < 0 || p.x >= 1) p.x -= Math.floor(p.x);
    }
  }

  render(ctx: CanvasRenderingContext2D, layout: SceneLayout, left: number, time: number): void {
    const { amplitude, rate, phase } = this.options.sway;
    for (const p of this.particles) {
      const x = left + p.x * layout.planeWidth + Math.sin(time * rate + p.x * phase) * amplitude;
      this.draw(ctx, x, p.y * layout.height, p.size);
    }
  }
}
