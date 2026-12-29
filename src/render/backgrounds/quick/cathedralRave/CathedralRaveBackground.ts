import type { createArtwork } from '@/render/backgrounds/quick/cathedralRave/Artwork';
import { Background, BackgroundFrame } from '@/scenes/Background';
import { newCanvas, sceneLayout, SceneLayers, SceneLayout } from '@/scenes/SceneLayers';

// Capture tools await the same split module before stepping time. The PWA precaches it.
let build: typeof createArtwork | undefined;
export async function loadCathedralRave() {
  build ??= (await import('@/render/backgrounds/quick/cathedralRave/Artwork')).createArtwork;
}

const CAMERA = { DRIFT: 0, DRIFT_RATE: 0, LEAN: 0, EASE: 0 };
// Lower the cost of the moving layers without repainting the stills or changing the court.
const LOW_SCALE = 0.6;
const VICTORY_SECONDS = 2.6;
const rows = (plan: SceneLayout) => [0, plan.height];

export class CathedralRaveBackground implements Background {
  readonly scene = 'cathedralRave';
  readonly overlayTint = 0.2;
  readonly steadyTint = true;
  readonly adaptiveDetail = true;
  private readonly reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private clock = 0;
  private victory = -VICTORY_SECONDS;
  private flare = 0;
  private art?: ReturnType<typeof createArtwork>;
  private phase = -1;
  private scale = 1;
  private readonly frames: CanvasRenderingContext2D[] = [];
  private readonly city = {
    rows,
    paint: (ctx: CanvasRenderingContext2D, plan: SceneLayout) => {
      if (!build) return;
      this.art = build(plan.isPortrait);
      this.art.cityscape(ctx);
    },
  };
  private readonly walls = {
    rows,
    paint: (ctx: CanvasRenderingContext2D) => {
      const plane = this.layers.cached(this.city);
      if (plane) this.art?.nave(ctx, plane.canvas);
    },
  };
  private readonly front = { rows, paint: (ctx: CanvasRenderingContext2D) => this.art?.front(ctx) };
  private readonly edges = {
    rows,
    paint: (ctx: CanvasRenderingContext2D, plan: SceneLayout) => {
      this.art?.edges(ctx);
      for (let i = 0; i < 4; i++) {
        const target = newCanvas(plan.width, plan.height)?.getContext('2d');
        if (target) this.frames.push(target);
      }
    },
  };
  private readonly layers: SceneLayers<SceneLayout> = new SceneLayers<SceneLayout>(
    (p) => sceneLayout(p, 0),
    CAMERA,
    [this.city, this.walls, this.front, this.edges].map((still) => ({ depth: 0, still })),
    {
      prepare: () => {},
      release: () => {
        this.art?.lighting.releaseCache();
        for (const canvas of this.art?.surfaces() ?? []) canvas.width = canvas.height = 0;
        for (const ctx of this.frames) ctx.canvas.width = ctx.canvas.height = 0;
        this.frames.length = 0;
        this.phase = -1;
        this.art = undefined;
      },
    },
  );

  constructor() {
    if (!build)
      void loadCathedralRave().catch(() => {
        /* The court remains playable without artwork. */
      });
  }
  private get burst() {
    return Math.max(0, 1 - (this.clock - this.victory) / VICTORY_SECONDS);
  }
  advance(dt: number) {
    if (!this.reduced) this.clock += dt;
    this.flare = Math.max(0, this.flare - dt * 3);
  }
  resume(seconds: number) {
    this.advance(seconds);
    this.phase = -1;
  }
  triggerDrop() {
    if (!this.reduced) this.victory = this.clock;
    if (this.phase >= 0) this.phase = 0;
  }
  onGoal() {
    this.flare = 1;
    if (this.phase >= 0) this.phase = 0;
  }
  prepareNext(ctx: CanvasRenderingContext2D, portrait: boolean, cacheScale = 1) {
    if (build) this.layers.prepare(ctx, portrait, 1, Math.min(1, cacheScale));
  }
  private fit(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const w = width * this.scale;
    if (ctx.canvas.width === w) return;
    ctx.canvas.width = w;
    ctx.canvas.height = height * this.scale;
    ctx.scale(this.scale, this.scale);
  }
  render(frame: BackgroundFrame) {
    const { ctx, isRotated } = frame;
    const plan =
      build && this.layers.prepare(ctx, isRotated, undefined, Math.min(1, frame.cacheScale ?? 1));
    const city = this.layers.cached(this.city),
      walls = this.layers.cached(this.walls),
      front = this.layers.cached(this.front),
      edges = this.layers.cached(this.edges);
    if (
      !plan ||
      !this.art?.ready() ||
      !city ||
      !walls ||
      !front ||
      !edges ||
      this.frames.length !== 4
    ) {
      ctx.fillStyle = '#100f24';
      ctx.fillRect(0, 0, 800, 500);
      return;
    }
    const { width, height } = plan;
    const [stage, dance, guests, composite] = this.frames;
    const detail = frame.detailReduction ?? 0;
    // The thresholds straddle the fade so a fluctuating rate cannot thrash the buffers.
    if (detail >= 1.8) this.scale = LOW_SCALE;
    if (detail < 1.1) this.scale = 1;
    const win = this.burst;
    const heat = this.reduced
      ? 0
      : Math.min(1, Math.max(frame.climax, frame.celebration, win * 2.5));
    const beat = this.reduced ? 0 : Math.max(frame.pulse, this.flare);
    // Stagger the three animation cels. Keep the table and its spectators on one clock.
    if (this.phase <= 0) {
      this.fit(stage, width, height);
      stage.drawImage(city.canvas, 0, 0, width, height);
      const back = { ...frame, ctx: stage };
      this.art.traffic(back, this.clock, heat);
      stage.drawImage(walls.canvas, 0, 0, width, height);
      this.art.danceFloor(back, this.clock, heat, this.victory, win, beat);
    }
    if (this.phase < 0 || this.phase === 1) {
      this.fit(dance, width, height);
      dance.clearRect(0, 0, width, height);
      this.art.dancers({ ...frame, ctx: dance }, this.clock, heat, win, beat);
    }
    if (this.phase < 0 || this.phase === 2) {
      this.fit(guests, width, height);
      guests.clearRect(0, 0, width, height);
      guests.drawImage(front.canvas, 0, 0, width, height);
      this.art.players(guests, this.clock, beat);
      guests.drawImage(edges.canvas, 0, 0, width, height);
    }
    this.phase = (this.phase + 1) % 3;
    ctx.save();
    if (isRotated) {
      ctx.translate(height, 0);
      ctx.rotate(Math.PI / 2);
    }
    this.fit(composite, width, height);
    composite.drawImage(stage.canvas, 0, 0, width, height);
    composite.drawImage(dance.canvas, 0, 0, width, height);
    composite.drawImage(guests.canvas, 0, 0, width, height);
    ctx.drawImage(composite.canvas, 0, 0, width, height);
    ctx.restore();
  }
  releaseCache() {
    this.layers.releaseCache();
  }
  get cacheBytes() {
    return (
      this.layers.cacheBytes +
      (this.art?.lighting.cacheBytes ?? 0) +
      this.frames.reduce((sum, c) => sum + c.canvas.width * c.canvas.height * 4, 0) +
      (this.art?.surfaces().reduce((sum, c) => sum + c.width * c.height * 4, 0) ?? 0)
    );
  }
}
