import { Background } from '@/scenes/Background';
import { SceneId } from '@/shared/scenes';

export interface SceneSource {
  readonly scene: SceneId;
  create(): Background;
}

interface Slot {
  source: SceneSource | Background;
  instance?: Background;
  lastFrame?: number;
}

/**
 * Logical state survives channel changes. Only the visible scene and one neighbour may
 * keep their pixel buffers. Preparing a future channel borrows the neighbour's place.
 */
export class SceneEngine {
  private readonly slots: Slot[];
  private current?: Slot;
  private neighbour?: Slot;

  constructor(sources: readonly (SceneSource | Background)[]) {
    this.slots = sources.map((source) => ({ source }));
  }

  private load(slot: Slot): Background {
    return (slot.instance ??= 'create' in slot.source ? slot.source.create() : slot.source);
  }

  public get visible(): Background | undefined {
    return this.current?.instance;
  }

  /** Pixel storage owned by the active scene, excluding the renderer's shared output. */
  public get cacheBytes(): number {
    return this.visible?.cacheBytes ?? 0;
  }

  public show(index: number, time: number, dt: number): Background {
    const next = this.slots[index];
    if (this.current !== next) {
      if (this.current) {
        if (this.neighbour !== next) this.neighbour?.instance?.releaseCache?.();
        this.neighbour = this.current;
      } else if (this.neighbour === next) {
        this.neighbour = undefined;
      }
      this.current = next;
      if (next.lastFrame !== undefined) {
        const elapsed = time - next.lastFrame - dt;
        if (elapsed > 0) next.instance?.resume?.(elapsed);
      }
    }
    next.lastFrame = time;
    return this.load(next);
  }

  /** The mystery card covers the last channel without advancing it. */
  public hide(): void {
    if (!this.current) return;
    this.neighbour?.instance?.releaseCache?.();
    this.neighbour = this.current;
    this.current = undefined;
  }

  public prepare(
    index: number,
    ctx: CanvasRenderingContext2D,
    portrait: boolean,
    cacheScale?: number,
  ): void {
    const next = this.slots[index];
    if (next === this.current) return;
    if (next !== this.neighbour) {
      this.neighbour?.instance?.releaseCache?.();
      this.neighbour = next;
    }
    this.load(next).prepareNext?.(ctx, portrait, cacheScale);
  }

  public dispose(): void {
    this.current?.instance?.releaseCache?.();
    this.neighbour?.instance?.releaseCache?.();
    this.current = this.neighbour = undefined;
    this.slots.length = 0;
  }
}
