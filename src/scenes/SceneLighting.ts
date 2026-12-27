import { newCanvas } from '@/scenes/SceneLayers';
import { mixHexColors, TWO_PI } from '@/shared/math';

/** A hex color at an alpha, for gradients' stops (built while painting, never per frame). */
export const rgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

// Elliptical pools of light, baked into the plane once.
export function halo(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  strength: number,
) {
  g.save();
  g.translate(x, y);
  g.scale(w, h);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, rgba(color, strength));
  grad.addColorStop(0.42, rgba(color, strength * 0.46));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

/** A soft round glow, painted once: neon halos, lamps, steam, near snowflakes. */
export interface GlowSprite {
  rgb: string;
  core: number;
  canvas: HTMLCanvasElement | null;
  /** Its gradient in a unit circle, for drawing it straight where there is no canvas. */
  gradient: CanvasGradient | null;
}

const GLOW_SIZE = 64; // px of a glow's canvas

/** The neon signs' letters, painted once into canvases of their own as the font allows. */
interface SignSprite {
  text: string;
  size: number;
  color: string;
  canvas: HTMLCanvasElement | null;
  scale: number;
}

/** A scene keeps its palette across evictions. Only the pixels are rebuilt on demand. */
export class SceneLighting {
  private readonly glows: GlowSprite[] = [];
  private readonly signs: SignSprite[] = [];
  /** Avoid probing for canvas support on every frame in a headless environment. */
  private readonly canPaint = newCanvas(1, 1) !== null;

  constructor(
    private readonly font: (size: number) => string,
    private readonly glowScale = 1,
  ) {}

  public glow(rgb: string, core: number): GlowSprite {
    const glow = { rgb, core, canvas: null, gradient: null };
    this.glows.push(glow);
    return glow;
  }

  public get cacheBytes(): number {
    let bytes = 0;
    for (const sprite of [...this.glows, ...this.signs]) {
      if (sprite?.canvas) bytes += sprite.canvas.width * sprite.canvas.height * 4;
    }
    return bytes;
  }

  public releaseCache(): void {
    for (const sign of this.signs) {
      if (sign?.canvas) sign.canvas.width = sign.canvas.height = 0;
    }
    this.signs.length = 0;
    for (const glow of this.glows) {
      if (glow.canvas) glow.canvas.width = glow.canvas.height = 0;
      glow.canvas = glow.gradient = null;
    }
  }

  /** A glow centred on (x, y) with radius r: its canvas stamped, or its gradient filled. */
  public stamp(
    ctx: CanvasRenderingContext2D,
    glow: GlowSprite,
    x: number,
    y: number,
    r: number,
    alpha: number,
    isAdditive: boolean,
    aspect = 1,
  ): void {
    if (alpha <= 0.005 || r <= 0) return;
    if (!glow.canvas && !glow.gradient) this.paintGlow(ctx, glow);
    const previousAlpha = ctx.globalAlpha;
    const previousBlend = isAdditive ? ctx.globalCompositeOperation : null;
    if (isAdditive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, alpha);
    if (glow.canvas) {
      ctx.drawImage(glow.canvas, x - r, y - r * aspect, r * 2, r * 2 * aspect);
    } else if (glow.gradient) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r, r * aspect);
      ctx.fillStyle = glow.gradient;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = previousAlpha;
    if (previousBlend) ctx.globalCompositeOperation = previousBlend;
  }

  private paintGlow(ctx: CanvasRenderingContext2D, glow: GlowSprite): void {
    const stops = (gradient: CanvasGradient) => {
      gradient.addColorStop(0, `rgba(${glow.rgb}, ${glow.core})`);
      gradient.addColorStop(0.45, `rgba(${glow.rgb}, ${glow.core * 0.35})`);
      gradient.addColorStop(1, `rgba(${glow.rgb}, 0)`);
    };
    const canvas = newCanvas(GLOW_SIZE, GLOW_SIZE);
    const g = canvas?.getContext('2d');
    if (canvas && g) {
      const h = GLOW_SIZE / 2;
      const gradient = g.createRadialGradient(h, h, 0, h, h, h);
      stops(gradient);
      g.fillStyle = gradient;
      g.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
      glow.canvas = canvas;
      return;
    }
    glow.gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    stops(glow.gradient);
  }

  /**
   * Neon letters: a wide faint stroke, a narrower brighter one and the white-hot tube, then a
   * glow; painted once per resolution into a canvas (once the game's font has loaded, so the
   * fallback is never kept), drawn at the neon's brightness.
   */
  public neonText(
    ctx: CanvasRenderingContext2D,
    slot: number,
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    glow: GlowSprite,
    alpha: number,
    scale: number,
  ): void {
    let sign = this.signs[slot];
    // Painted again at a new resolution, or once the font it waited for has come
    if (alpha <= 0) return;
    if (
      !sign ||
      sign.text !== text ||
      sign.color !== color ||
      sign.scale !== scale ||
      sign.size !== size ||
      (!sign.canvas && this.canPaint)
    ) {
      if (sign?.canvas) sign.canvas.width = sign.canvas.height = 0;
      sign = { text, size, color, canvas: this.paintSign(text, size, color, scale), scale };
      this.signs[slot] = sign;
    }
    const a = Math.min(1, alpha);
    if (sign.canvas) {
      const w = sign.canvas.width / scale;
      const h = sign.canvas.height / scale;
      const previousAlpha = ctx.globalAlpha;
      ctx.globalAlpha = a;
      ctx.drawImage(
        sign.canvas,
        Math.round((x - w / 2) * scale) / scale,
        Math.round((y - h / 2) * scale) / scale,
        w,
        h,
      );
      ctx.globalAlpha = previousAlpha;
    } else {
      ctx.save();
      ctx.translate(x, y);
      this.strokeNeon(ctx, text, size, color, a);
      ctx.restore();
    }
    this.stamp(ctx, glow, x, y, size * 2.6 * this.glowScale, 0.35 * alpha, true);
  }

  private paintSign(
    text: string,
    size: number,
    color: string,
    scale: number,
  ): HTMLCanvasElement | null {
    const font = this.font(size);
    // A fallback font kept forever would be a worse sign than drawing it straight a while
    if (!this.canPaint || document.fonts?.check?.(font, text) === false) return null;
    const probe = newCanvas(1, 1)?.getContext('2d');
    if (!probe) return null;
    probe.font = font;
    const width = probe.measureText(text).width + size;
    const height = size * 1.8;
    const canvas = newCanvas(width * scale, height * scale);
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return null;
    g.scale(scale, scale);
    g.translate(width / 2, height / 2);
    this.strokeNeon(g, text, size, color, 1);
    return canvas;
  }

  private strokeNeon(
    g: CanvasRenderingContext2D,
    text: string,
    size: number,
    color: string,
    alpha: number,
  ): void {
    g.font = this.font(size);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = color;
    g.globalAlpha = 0.22 * alpha;
    g.lineWidth = size * 0.21;
    g.strokeText(text, 0, 0);
    g.globalAlpha = 0.6 * alpha;
    g.lineWidth = size * 0.055;
    g.strokeText(text, 0, 0);
    g.globalAlpha = alpha;
    g.fillStyle = mixHexColors(color, '#ffffff', 0.5);
    g.fillText(text, 0, 0);
    g.globalAlpha = 1;
  }
}
