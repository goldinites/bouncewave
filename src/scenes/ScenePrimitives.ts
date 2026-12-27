import { halo } from '@/scenes/SceneLighting';
import { mixHexColors, TWO_PI } from '@/shared/math';

type Brush = CanvasRenderingContext2D;

export const verticalGradient = (
  g: CanvasRenderingContext2D,
  y0: number,
  y1: number,
  stops: readonly string[],
) => {
  const gradient = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((color, i) => gradient.addColorStop(i / Math.max(1, stops.length - 1), color));
  return gradient;
};

export function facet(g: Brush, color: string, ...points: number[]) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
  g.fill();
}

export interface Boulder {
  x: number;
  y: number;
  rw: number;
  rh: number;
  /** Icicles under its snow cap: x and length, px. */
  icicles: number[];
  drift: boolean;
}

interface StonePalette {
  base: string;
  shadow: string;
  facets: readonly [string, string];
  rimSide: number;
  snow?: { base: string; shade: string; light: string };
}

/** A boulder with its snow cap, a highlight on the lit side and icicles under the cap. */
export function paintBoulder(g: Brush, b: Boulder, palette: StonePalette, light?: string): void {
  const { x, y, rw, rh } = b;
  const shade = g.createLinearGradient(0, y - rh, 0, y + rh * 0.4);
  shade.addColorStop(0, mixHexColors(palette.base, '#ffffff', 0.08));
  shade.addColorStop(1, palette.shadow);
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(x - rw, y + rh * 0.3);
  g.bezierCurveTo(x - rw, y - rh * 0.6, x - rw * 0.4, y - rh, x, y - rh);
  g.bezierCurveTo(x + rw * 0.5, y - rh, x + rw, y - rh * 0.5, x + rw, y + rh * 0.3);
  g.closePath();
  g.fill();
  facet(
    g,
    palette.facets[0],
    x - rw,
    y + rh * 0.26,
    x - rw * 0.76,
    y - rh * 0.59,
    x - rw * 0.19,
    y - rh * 0.78,
    x - rw * 0.43,
    y + rh * 0.21,
  );
  facet(
    g,
    palette.facets[1],
    x - rw * 0.36,
    y + rh * 0.2,
    x - rw * 0.1,
    y - rh * 0.87,
    x + rw * 0.54,
    y - rh * 0.74,
    x + rw * 0.78,
    y - rh * 0.5,
    x + rw * 0.02,
    y - rh * 0.36,
  );
  if (light) halo(g, x - rw * 0.5, y - rh * 0.28, rw * 0.56, rh * 0.65, light, 0.21);
  const { snow } = palette;
  if (!snow) return;
  g.fillStyle = snow.shade;
  g.beginPath();
  g.ellipse(x, y - rh * 0.78, rw * 0.78, rh * 0.32, 0, Math.PI, TWO_PI);
  g.fill();
  g.fillStyle = snow.base;
  g.beginPath();
  g.ellipse(x - rw * 0.04, y - rh * 0.82, rw * 0.72, rh * 0.3, 0, Math.PI, TWO_PI);
  g.fill();
  g.fillStyle = snow.light;
  g.beginPath();
  g.ellipse(
    x + palette.rimSide * rw * 0.3,
    y - rh * 0.98,
    rw * 0.28,
    rh * 0.08,
    0,
    Math.PI,
    TWO_PI,
  );
  g.fill();
  paintIcicles(g, b.icicles, y - rh * 0.72, snow.light);
  if (b.drift) {
    g.fillStyle = snow.base;
    g.beginPath();
    g.ellipse(x + rw * 1.1, y - rh * 0.25 + 3, rw * 0.6, 4, 0, Math.PI, TWO_PI);
    g.fill();
  }
}

/** Icicles hanging from a line, given as pairs of x and length. */
export function paintIcicles(g: Brush, icicles: readonly number[], y: number, color: string): void {
  const alpha = g.globalAlpha;
  g.fillStyle = color;
  g.globalAlpha = 0.8;
  g.beginPath();
  for (let i = 0; i < icicles.length; i += 2) {
    const x = icicles[i];
    g.moveTo(x - 1.2, y);
    g.lineTo(x + 1.2, y);
    g.lineTo(x, y + icicles[i + 1]);
  }
  g.fill();
  g.globalAlpha = alpha;
}

interface LanternPalette {
  glow: string;
  caps: string;
  frame: string;
  paper: readonly string[];
  ribs: string;
}
export function paintLantern(g: Brush, x: number, y: number, r: number, palette: LanternPalette) {
  halo(g, x, y, 6 * r, 6 * r, palette.glow, 0.65);
  g.fillStyle = palette.caps;
  g.fillRect(x - r * 0.9, y - r * 1.72, r * 1.8, r * 0.52);
  g.fillRect(x - r * 0.8, y + r * 1.2, r * 1.6, r * 0.4);
  g.fillStyle = palette.frame;
  g.fillRect(x - r * 0.55, y - r * 1.6, r * 1.1, r * 3.2);
  g.fillStyle = verticalGradient(g, y - r * 1.45, y + r * 1.45, palette.paper);
  g.beginPath();
  g.ellipse(x, y, r, r * 1.38, 0, 0, TWO_PI);
  g.fill();
  g.fillStyle = palette.ribs;
  for (let i = -2; i <= 2; i++) g.fillRect(x - r * 0.9, y + r * i * 0.42, r * 1.8, 0.7);
}

export interface WindowPane {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'dark' | 'lit' | 'tv';
  curtain: string;
}

interface WindowPalette {
  dark: string;
  curtainShade: string;
  screen: string;
  screenShade: string;
  ledge: string;
}

/** Occupants belong to the scene and are painted between the curtains and sill. */
export function paintWindow<T extends WindowPane>(
  g: Brush,
  win: T,
  palette: WindowPalette,
  occupant?: (g: Brush, win: T) => void,
): void {
  const { x, y, w, h } = win;
  if (win.kind === 'lit') {
    g.fillStyle = win.curtain;
    g.fillRect(x, y, w, h);
    // Curtains drawn to either side
    g.fillStyle = mixHexColors(win.curtain, palette.curtainShade, 0.45);
    g.fillRect(x, y, w * 0.22, h);
    g.fillRect(x + w * 0.78, y, w * 0.22, h);
    occupant?.(g, win);
  } else if (win.kind === 'tv') {
    g.fillStyle = palette.screen;
    g.fillRect(x, y, w, h);
    g.fillStyle = palette.screenShade;
    g.fillRect(x + 2, y + h * 0.5, w - 4, h * 0.5);
  } else {
    g.fillStyle = palette.dark;
    g.fillRect(x, y, w, h);
  }
  g.fillStyle = palette.ledge;
  g.fillRect(x - 1, y + h, w + 2, 1.5);
}
