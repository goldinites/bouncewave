import { newCanvas } from '@/scenes/SceneLayers';

type Brush = CanvasRenderingContext2D;

interface SpriteOptions<K> {
  width: number;
  height: number;
  pivotX: number;
  pivotY: number;
  /** Draw relative to the pivot so direct drawing and cached playback agree. */
  paint(ctx: Brush, key: K): void;
}

/** All instances of one variant share pixels. Position, angle and size belong to the draw call. */
export class SpriteSet<K extends string> {
  private readonly images = new Map<K, HTMLCanvasElement>();
  private scale = 0;

  constructor(
    private readonly keys: readonly K[],
    private readonly options: SpriteOptions<K>,
  ) {}

  prepare(scale: number): void {
    if (this.scale === scale) return;
    this.releaseCache();
    this.scale = scale;
    const { width, height, pivotX, pivotY, paint } = this.options;
    for (const key of this.keys) {
      if (this.images.has(key)) continue;
      const canvas = newCanvas(width * scale, height * scale);
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) continue;
      ctx.scale(scale, scale);
      ctx.translate(pivotX, pivotY);
      paint(ctx, key);
      this.images.set(key, canvas);
    }
  }

  draw(ctx: Brush, key: K, x: number, y: number, size = 1, angle = 0): void {
    const { width, height, pivotX, pivotY, paint } = this.options;
    const image = this.images.get(key);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (image) {
      ctx.drawImage(image, -pivotX * size, -pivotY * size, width * size, height * size);
    } else {
      ctx.scale(size, size);
      paint(ctx, key);
    }
    ctx.restore();
  }

  get cacheBytes(): number {
    let bytes = 0;
    for (const image of this.images.values()) bytes += image.width * image.height * 4;
    return bytes;
  }

  releaseCache(): void {
    for (const image of this.images.values()) image.width = image.height = 0;
    this.images.clear();
    this.scale = 0;
  }
}
