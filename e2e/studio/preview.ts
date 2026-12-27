import { Ball } from '@/match/Ball';
import { COURT, PADDLE } from '@/match/config';
import { Paddle } from '@/match/Paddle';
import { BackgroundRenderer } from '@/render/BackgroundRenderer';
import { OnsenBackground } from '@/render/backgrounds/OnsenBackground';
import { CourtRenderer } from '@/render/CourtRenderer';
import { EntityRenderer } from '@/render/EntityRenderer';
import { seededRandom } from '@/shared/random';
import { COLORS } from '@/shared/palette';

export interface Cathedral {
  titles: [string, string][];
  draw(
    index: number,
    portrait: boolean,
    mode: number,
    time: number,
    hidden: ReadonlySet<string>,
  ): HTMLCanvasElement;
  readonly cacheBytes: number;
  release(): void;
}

export interface Settings {
  scene: number;
  mode: number;
  portrait: boolean;
  court: boolean;
  paused: boolean;
  hidden: ReadonlySet<string>;
}

const moods = [
  { laserIntensity: 1, climax: 0 },
  { laserIntensity: 0.12, climax: 0 },
  { laserIntensity: 0.6, climax: 1 },
];

class Resort extends OnsenBackground {
  private readonly totals = new Map<string, number>();
  private readonly names: string[] = [];

  constructor() {
    super();
    this.layers.onLayer = (index, ms) => {
      const name = this.names[index];
      this.totals.set(name, (this.totals.get(name) ?? 0) + ms);
    };
  }

  summary(frames: number) {
    const particles = Object.entries(this.particleCounts).reduce(
      (sum, [name, count]) => sum + (this.totals.has(name) ? count : 0),
      0,
    );
    const times = Object.fromEntries(Array.from(this.totals, ([name, ms]) => [name, ms / frames]));
    this.totals.clear();
    return { particles, times };
  }

  showLayers(hidden: ReadonlySet<string>) {
    this.totals.clear();
    this.names.length = 0;
    this.visibleLayers.length = 0;
    for (const [name, layer] of Object.entries(this.composition)) {
      if (hidden.has(name)) continue;
      this.names.push(name);
      this.visibleLayers.push(layer);
    }
  }
}

export type ResortLayer = keyof Resort['composition'];

// Fix the composition across reloads without changing the sketch gallery's randomness.
function createResort() {
  const random = Math.random;
  try {
    Math.random = seededRandom(0x946288a9);
    return new Resort();
  } finally {
    Math.random = random;
  }
}

export interface Stats {
  fps: number;
  ms: number;
  bytes: number;
  particles: number;
  times: Record<string, number>;
}

export class Preview {
  private readonly resort = createResort();
  private readonly renderer = new BackgroundRenderer([this.resort]);
  private readonly ball = new Ball();
  private readonly left = new Paddle(0, PADDLE.OFFSET_X, COLORS.CYAN);
  private readonly right = new Paddle(
    1,
    COURT.WIDTH - PADDLE.OFFSET_X - this.left.spec.width,
    COLORS.PINK,
  );
  private time = 0;
  private resortTime = 0;
  private win = 0;
  private request = 0;
  private last = 0;
  private start = 0;
  private frames = 0;
  private cost = 0;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly mini: CanvasRenderingContext2D,
    private readonly cathedral: Cathedral,
    private readonly report: (stats: Stats) => void,
  ) {}

  update(settings: Settings) {
    this.disposeClock();
    this.resort.showLayers(settings.hidden);
    if (settings.scene === 0) this.cathedral.release();
    else this.resort.releaseCache();
    this.start = this.last = performance.now();
    this.frames = this.cost = 0;
    const tick = (now: number) => {
      const dt = settings.paused ? 0 : Math.min(0.07, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      const before = performance.now();
      this.draw(settings, dt);
      const cost = performance.now() - before;
      const bytes = settings.scene === 0 ? this.resort.cacheBytes : this.cathedral.cacheBytes;
      if (this.frames === 0 && now === this.start)
        this.report({ fps: 0, ms: cost, bytes, ...this.resort.summary(1) });
      else {
        this.frames++;
        this.cost += cost;
        if (now - this.start >= 500) {
          this.report({
            fps: Math.round((this.frames * 1000) / (now - this.start)),
            ms: this.cost / this.frames,
            bytes,
            ...this.resort.summary(this.frames),
          });
          this.start = now;
          this.frames = this.cost = 0;
        }
      }
      if (!settings.paused) this.request = requestAnimationFrame(tick);
    };
    tick(this.start);
  }

  react(win: boolean) {
    if (win) {
      this.win = 1;
      this.resort.triggerDrop();
    } else this.resort.onGoal();
  }

  private draw({ scene, portrait, mode, court, hidden }: Settings, dt: number) {
    const { ctx, mini, ball, left, right } = this;
    this.time += dt;
    const t = this.time;
    const w = portrait ? COURT.HEIGHT : COURT.WIDTH;
    const h = portrait ? COURT.WIDTH : COURT.HEIGHT;
    if (ctx.canvas.width !== w) {
      ctx.canvas.width = w;
      ctx.canvas.height = h;
      mini.canvas.width = w / 4;
      mini.canvas.height = h / 4;
    }
    const mood = moods[mode];
    // Both previews use the same scripted rally so silhouettes can be compared at rest.
    const phase = Math.abs((t % 4) - 2) / 2;
    const edge = left.x + left.spec.width + ball.radius;
    ball.drawX = edge + (COURT.WIDTH - 2 * edge) * phase;
    ball.drawY = COURT.HEIGHT / 2 + Math.sin(t * 2.4) * 156;
    left.drawY = right.drawY = ball.drawY;
    ctx.fillStyle = '#080719';
    ctx.fillRect(0, 0, w, h);
    if (scene) ctx.drawImage(this.cathedral.draw(scene - 1, portrait, mode, t, hidden), 0, 0);
    ctx.save();
    if (portrait) {
      ctx.translate(0, h);
      ctx.rotate(-Math.PI / 2);
    }
    if (!scene) {
      this.resortTime += dt;
      this.win = Math.max(0, this.win - dt * 0.5);
      const pulse = (1 - ((this.resortTime * 1.8) % 1)) ** 3;
      this.renderer.render(
        ctx,
        null,
        this.resortTime,
        0,
        portrait,
        { ...mood, celebration: this.win },
        pulse,
        true,
        court ? ball : null,
      );
    }
    if (court) {
      CourtRenderer.render(ctx);
      for (const paddle of [left, right]) EntityRenderer.renderPaddle(ctx, paddle, 1);
      EntityRenderer.renderBall(ctx, ball, 6, t, 0, mood.climax);
    }
    ctx.restore();
    mini.drawImage(ctx.canvas, 0, 0, mini.canvas.width, mini.canvas.height);
  }

  private disposeClock() {
    cancelAnimationFrame(this.request);
  }
  dispose() {
    this.disposeClock();
    this.renderer.dispose();
    this.cathedral.release();
  }
}
