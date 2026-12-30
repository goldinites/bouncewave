import { newCanvas } from '@/scenes/SceneLayers';

/** A batch is one yield of the scene's painter. Only finished textures can be sampled. */
export class ProgressiveTextures<P> {
  private readonly images: (HTMLCanvasElement | null)[] = [];
  private painting?: Generator<void>;

  constructor(
    private readonly count: number,
    private readonly size: (plan: P) => { width: number; height: number },
    private readonly paint: (
      plan: P,
      index: number,
      ctx: CanvasRenderingContext2D,
    ) => Generator<void>,
  ) {}

  /** Use the same sequence when a direct entry requires all remaining batches at once. */
  prepare(plan: P, finish = false): void {
    while (this.painting || this.images.length < this.count) {
      if (!this.painting) {
        const index = this.images.length;
        const { width, height } = this.size(plan);
        const canvas = newCanvas(width, height);
        this.images.push(canvas);
        const ctx = canvas?.getContext('2d');
        if (!ctx) continue;
        this.painting = this.paint(plan, index, ctx);
      }
      if (this.painting.next().done) this.painting = undefined;
      if (!finish) break;
    }
  }

  get(index: number) {
    if (this.painting && index === this.images.length - 1) return null;
    return this.images[index] ?? null;
  }

  get cacheBytes() {
    let bytes = 0;
    for (const canvas of this.images) if (canvas) bytes += canvas.width * canvas.height * 4;
    return bytes;
  }

  releaseCache(): void {
    this.painting = undefined;
    for (const canvas of this.images) if (canvas) canvas.width = canvas.height = 0;
    this.images.length = 0;
  }
}
