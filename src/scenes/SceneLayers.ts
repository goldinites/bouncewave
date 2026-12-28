import { COURT } from '@/match/config';
import { BackdropBall, BackgroundFrame } from '@/scenes/Background';
import { clamp } from '@/shared/math';

// The canvases' resolution never goes past this many pixels a game unit, for memory's sake
const MAX_CACHE_SCALE = 2;
const REFRESH_TOLERANCE = 0.0005; // seconds of browser timestamp rounding

export function newCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas.getContext('2d') ? canvas : null;
}

/** Standalone previews use the scale of their drawing surface. */
function scaleOf(ctx: CanvasRenderingContext2D): number {
  const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  if (!transform || typeof transform.a !== 'number') return 1;
  return Math.hypot(transform.a, transform.b);
}

export interface SceneLayout {
  isPortrait: boolean;
  width: number;
  height: number;
  /** Includes equal margins on both sides for camera travel. */
  planeWidth: number;
}

export function sceneLayout(isPortrait: boolean, margin: number): SceneLayout {
  const width = isPortrait ? COURT.HEIGHT : COURT.WIDTH;
  const height = isPortrait ? COURT.WIDTH : COURT.HEIGHT;
  return { isPortrait, width, height, planeWidth: width + margin * 2 };
}

interface Still<P> {
  rows(plan: P): number[];
  paint(ctx: CanvasRenderingContext2D, plan: P): void;
}

interface Layer<P, F> {
  depth: number;
  still?: Still<P>;
  animate?(frame: F, plan: P, x: number): void;
}

/** The layers through this one form a self-contained, opaque backdrop. */
interface Backdrop<P, F> {
  through: Layer<P, F>;
  fps: number;
}

interface CameraSettings {
  DRIFT: number; // px
  DRIFT_RATE: number; // rad/s
  LEAN: number; // px
  EASE: number; // 1/s
}

/** A still plane as painted at one resolution, or null where no canvas could be had. */
export interface CachedPlane {
  canvas: HTMLCanvasElement;
  top: number;
  height: number;
  scale: number;
}

function drawStill<P extends SceneLayout>(
  ctx: CanvasRenderingContext2D,
  plan: P,
  x: number,
  cached: CachedPlane | null | undefined,
  paint: (ctx: CanvasRenderingContext2D, plan: P) => void,
): void {
  if (cached) {
    // Snap to the source grid even when the destination is downsampled.
    const { scale } = cached;
    const left = Math.round(x * scale) / scale;
    ctx.drawImage(cached.canvas, left, cached.top, plan.planeWidth, cached.height);
    return;
  }
  ctx.save();
  ctx.translate(x, 0);
  paint(ctx, plan);
  ctx.restore();
}

/** Paint in declared order. Depth controls motion independently of occlusion. */
export class SceneLayers<P extends SceneLayout, F extends BackgroundFrame = BackgroundFrame> {
  readonly landscape: P;
  readonly portrait: P;
  private readonly cache = new Map<Still<P>, CachedPlane | null>();
  private readonly stills: Still<P>[];
  private current?: P;
  private resolution = 0;
  private lookX = COURT.WIDTH / 2;
  private lookY = COURT.HEIGHT / 2;
  private lean = 0;
  private pan = 0;
  private backdrop?: CanvasRenderingContext2D;
  private paintedAt = -Infinity;

  constructor(
    makePlan: (portrait: boolean) => P,
    private readonly view: CameraSettings,
    private readonly layers: readonly Layer<P, F>[],
    private readonly sprites?: { prepare(scale: number): void; release(): void },
    private readonly refresh?: Backdrop<P, F>,
  ) {
    this.landscape = makePlan(false);
    this.portrait = makePlan(true);
    this.stills = [...new Set(layers.flatMap((layer) => (layer.still ? [layer.still] : [])))];
  }

  get scale(): number {
    return this.resolution;
  }

  advance(dt: number, ball: BackdropBall): void {
    // When the ball disappears, return to centre without revealing its position.
    const ease = 1 - Math.exp(-this.view.EASE * dt);
    this.lookX += ((ball?.drawX ?? COURT.WIDTH / 2) - this.lookX) * ease;
    this.lookY += ((ball?.drawY ?? COURT.HEIGHT / 2) - this.lookY) * ease;
    const lean = ball ? (ball.drawX / COURT.WIDTH - 0.5) * 2 : 0;
    this.lean += (lean - this.lean) * ease;
  }

  get focusX(): number {
    return this.current === this.portrait ? this.lookY : this.lookX;
  }
  get focusY(): number {
    return this.current === this.portrait ? COURT.WIDTH - this.lookX : this.lookY;
  }

  offset(depth: number): number {
    const plan = this.current ?? this.landscape;
    const margin = (plan.planeWidth - plan.width) / 2;
    return -margin + clamp(this.pan * depth, -margin, margin);
  }

  /** Reflections can sample a painted plane without keeping a second canvas. */
  cached(still: Still<P>) {
    return this.cache.get(still);
  }

  get cacheBytes(): number {
    const canvas = this.backdrop?.canvas;
    let bytes = canvas ? canvas.width * canvas.height * 4 : 0;
    for (const plane of this.cache.values()) {
      if (plane) bytes += plane.canvas.width * plane.canvas.height * 4;
    }
    return bytes;
  }

  private releaseBackdrop(): void {
    if (this.backdrop) this.backdrop.canvas.width = this.backdrop.canvas.height = 0;
    this.backdrop = undefined;
    this.invalidateBackdrop();
  }

  releaseCache(): void {
    this.releaseBackdrop();
    for (const plane of this.cache.values()) {
      if (plane) plane.canvas.width = plane.canvas.height = 0;
    }
    this.cache.clear();
    if (this.current) this.sprites?.release();
    this.current = undefined;
  }

  prepare(
    ctx: CanvasRenderingContext2D,
    portrait: boolean,
    count = this.stills.length,
    cacheScale = scaleOf(ctx),
  ): P {
    const scale = clamp(Math.round(cacheScale * 100) / 100, 0.25, MAX_CACHE_SCALE);
    const plan = portrait ? this.portrait : this.landscape;
    if (this.current !== plan || this.resolution !== scale) {
      this.releaseCache();
      this.resolution = scale;
      this.current = plan;
      this.sprites?.prepare(scale);
    }
    const end = Math.min(this.stills.length, this.cache.size + count);
    for (let i = this.cache.size; i < end; i++) {
      const still = this.stills[i];
      const [from, bottom] = still.rows(plan);
      // From a whole pixel of the layer, so it is copied plainly
      const top = Math.floor(from * scale) / scale;
      const height = Math.ceil((bottom - top) * scale) / scale;
      const canvas = newCanvas(plan.planeWidth * scale, height * scale);
      const g = canvas?.getContext('2d');
      if (!canvas || !g) {
        this.cache.set(still, null);
        continue;
      }
      g.scale(scale, scale);
      g.translate(0, -top);
      still.paint(g, plan);
      this.cache.set(still, { canvas, top, height, scale });
    }
    return plan;
  }

  /** Studio times the cached copy and animation together, after cache preparation. */
  onLayer?: (index: number, ms: number) => void;

  invalidateBackdrop(): void {
    this.paintedAt = -Infinity;
  }

  render(frame: F): void {
    const { ctx, time, isRotated } = frame;
    const plan = this.prepare(ctx, isRotated, this.stills.length, frame.cacheScale);
    this.pan = Math.sin(time * this.view.DRIFT_RATE) * this.view.DRIFT + this.lean * this.view.LEAN;
    const split =
      this.refresh && frame.cacheBackdrop && !this.onLayer
        ? this.paintBackdrop(frame, plan, this.refresh)
        : 0;
    if (!split && this.backdrop) this.releaseBackdrop();
    this.paint(frame, plan, split, this.layers.length);
  }

  /** Composite the whole group together to preserve blending between its layers. */
  private paintBackdrop(frame: F, plan: P, refresh: Backdrop<P, F>): number {
    const split = this.layers.indexOf(refresh.through) + 1;
    if (!split) return 0;
    const { ctx, time } = frame;
    const { width, height } = ctx.canvas;
    const back = (this.backdrop ??= newCanvas(width, height)?.getContext('2d') ?? undefined);
    if (!back) return 0;
    if (back.canvas.width !== width || back.canvas.height !== height) {
      back.canvas.width = width;
      back.canvas.height = height;
      this.invalidateBackdrop();
    }
    if (time < this.paintedAt || time - this.paintedAt >= 1 / refresh.fps - REFRESH_TOLERANCE) {
      back.setTransform(width / COURT.WIDTH, 0, 0, height / COURT.HEIGHT, 0, 0);
      this.paint({ ...frame, ctx: back }, plan, 0, split);
      this.paintedAt = time;
    }
    ctx.drawImage(back.canvas, 0, 0, COURT.WIDTH, COURT.HEIGHT);
    return split;
  }

  private paint(frame: F, plan: P, from: number, end: number): void {
    const { ctx, isRotated } = frame;
    ctx.save();
    if (isRotated) {
      ctx.translate(COURT.WIDTH / 2, COURT.HEIGHT / 2);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-plan.width / 2, -plan.height / 2);
    }
    const measure = this.onLayer;
    for (let index = from; index < end; index++) {
      const { depth, still, animate } = this.layers[index];
      const start = measure ? performance.now() : 0;
      const x = this.offset(depth);
      if (still) drawStill(ctx, plan, x, this.cache.get(still), still.paint);
      animate?.(frame, plan, x);
      if (measure) measure(index, performance.now() - start);
    }
    ctx.restore();
  }
}
