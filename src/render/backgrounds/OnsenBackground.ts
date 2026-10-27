import { COURT } from '@/match/config';
import { BackdropBall, Background, BackgroundFrame } from '@/render/backgrounds/Background';
import { clamp, mixHexColors, randomRange, TWO_PI } from '@/shared/math';

/*
 * The onsen resort of the 80s at night (7б.1, the concept in docs/backgrounds/onsen-concept.html):
 * stars, ridges in haze, a gondola cable across the sky, ski-run lights down the slope, chalets
 * among snowy cedars; on the left a concrete 80s hotel with the pink ONSEN sign on its roof and a
 * cyan vertical one on its corner; the hot spring in front, and its macaques watching the ball.
 *
 * Drawn in planes that drift apart as the view leans toward the ball: the sky, the forest, the
 * bank (hotel, boulders, water), the bathers and the steam, the near rocks. The still planes are
 * painted once into canvases of their own, at the layer's resolution, and copied each frame.
 */

// The neon night's colors (the concept's light "B")
const PAL = {
  SKY: ['#03041a', '#0d0c34', '#2a1650'],
  HORIZON_GLOW: '#7a2a9a',
  RIDGE_FAR: '#241f4c',
  RIDGE_NEAR: '#15133a',
  SNOW_FAR: '#6a6aa8',
  SNOW_NEAR: '#4c4a86',
  FOG: '#3a2c6c',
  FOREST: '#0c0c24',
  FOREST_BACK: '#1a1840',
  FOREST_SNOW: '#8e8ec8',
  FOREST_SNOW_SHADE: '#4e4e86',
  ROCK: '#1e1c3a',
  ROCK_SHADE: '#0c0c1c',
  SNOW: '#9a9ad0',
  SNOW_SHADE: '#50508a',
  SNOW_LIGHT: '#d8c8ff',
  RIM_LIGHT: '#ff6ac0',
  WATER: ['#20205a', '#0e0e32', '#06061a'],
  FUR: '#7e7486',
  FUR_DARK: '#4e465a',
  BUILDING: '#14122e',
  PINK: '#ff4fa8',
  CYAN: '#3ff0ff',
  AMBER: '#ffd890',
  WINDOW_WARM: '#ffc070',
} as const;
const FOG_ALPHA = 0.45;
// The glows' reach in the haze: how far a neon light spreads round itself
const NEON_GLOW = 1.5;
// The light comes from the sign's side, on the left: the rim light falls on the bathers' left
const RIM_SIDE = -1;

// How far laserIntensity (full behind the menus, low during play) may dim the lights: a floor,
// so the resort never goes dark, only calmer during play
const LIGHT_INTENSITY_FLOOR = 0.6;

/** Planes' depths: how far each one follows the view's lean, the near ones most. */
const DEPTH = {
  SKY: 0.06,
  FOREST: 0.22,
  BANK: 0.45,
  STEAM: 0.55,
  BATHERS: 0.58,
  FRONT: 1.1,
  FLAKES: 1.3,
} as const;
// The view drifts slowly on its own and leans toward the ball, px of the frame
const VIEW = { DRIFT: 12, DRIFT_RATE: 0.11, LEAN: 14, EASE: 3 } as const; // px, rad/s, px, 1/s
// Margin painted beyond either edge of every plane, so the drift never shows its end, px
const MARGIN = 40;

const SNOW_FAR = { COUNT: 48, FALL: [0.02, 0.045], SIZE: [0.7, 1.5] } as const; // frames/s, px
const SNOW_NEAR = { COUNT: 12, FALL: [0.07, 0.13], SIZE: [3, 9] } as const;
// Fewer, denser puffs: each one fills a large soft disc, the frame's dearest thing to draw
const STEAM = { COUNT: 18, RISE: 0.09, SWAY: 14, ALPHA: 0.12, HOT_ALPHA: 0.1 } as const; // frames/s, px
const GONDOLAS = { COUNT: 5, SPEED: 0.012 } as const; // cable lengths/s
const RIPPLES = { COUNT: 8, LIFE: 1.6 } as const; // s
// A goal startles the bathers and wakes the sleeper; the win makes the young one dive
const STARTLE = { FADE: 1.2, WAKE: 3 } as const; // 1/s, s
const DIVE = { DOWN: 0.35, UP_FROM: 2.1, UP: 0.6, END: 3.2, SPLASH: 1.2 } as const; // s
const FLASH_FADE = 0.8; // 1/s
// A beat as the warehouse hears it: the pulse jumping high from low
const BEAT = { ON: 0.8, OFF: 0.5 } as const;
const BPM_FALLBACK = 96; // the run's lights chase on their own when no beat comes

const SIGN_FONT = "'Tektur Variable', 'Yu Gothic', 'Hiragino Sans', 'Meiryo', sans-serif";
const NOREN_FONT = "'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif JP', 'MS Mincho', serif";
const SIGN_TEXT = 'ONSEN ♨';
const SIGN_LETTERS = ['オ', 'ン', 'セ', 'ン'] as const;
const CURTAINS = ['#ffcf86', '#ffb0c8', '#ffd8a0', '#c8f0e8'] as const;
const CANS = ['#d94a3a', '#e8b33a', '#3aa36a', '#e8e0c8', '#3a7fd9', '#c84aa8'] as const;
const WATER_DASH = [6, 4];
const NO_DASH: number[] = [];
// The canvases' resolution never goes past this many pixels a game unit, for memory's sake
const MAX_CACHE_SCALE = 2;

type Mood = 'calm' | 'grumpy' | 'sleep';

interface Bather {
  x: number;
  y: number;
  size: number;
  mood: Mood;
  baby?: boolean;
  towel?: boolean;
  lean?: boolean;
  diver?: boolean;
  snow: number;
  /** Ruffles its fur its own way. */
  seed: number;
}

const BATHERS_LANDSCAPE: readonly Bather[] = [
  { x: 0.22, y: 0.79, size: 27, mood: 'calm', baby: true, snow: 0.3, seed: 1.1 },
  { x: 0.37, y: 0.72, size: 19, mood: 'grumpy', towel: true, snow: 0, seed: 2.7 },
  { x: 0.63, y: 0.81, size: 28, mood: 'sleep', lean: true, snow: 0.4, seed: 4.2 },
  { x: 0.86, y: 0.72, size: 20, mood: 'calm', diver: true, snow: 0, seed: 5.9 },
];
const BATHERS_PORTRAIT: readonly Bather[] = [
  { x: 0.28, y: 0.7, size: 24, mood: 'calm', baby: true, snow: 0.3, seed: 1.1 },
  { x: 0.72, y: 0.66, size: 18, mood: 'grumpy', towel: true, snow: 0, seed: 2.7 },
  { x: 0.5, y: 0.82, size: 27, mood: 'sleep', lean: true, snow: 0.4, seed: 4.2 },
  { x: 0.84, y: 0.76, size: 20, mood: 'calm', diver: true, snow: 0, seed: 5.9 },
];

interface Cedar {
  x: number;
  height: number;
}

interface Boulder {
  x: number;
  y: number;
  rw: number;
  rh: number;
  /** Icicles under its snow cap: x and length, px. */
  icicles: number[];
  drift: boolean;
}

interface HotelWindow {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'dark' | 'lit' | 'tv';
  curtain: string;
  /** Who stands at a lit window: someone in a yukata, a macaque peeking in, or no one. */
  who: 'none' | 'guest' | 'monkey';
}

/**
 * Everything one orientation's picture is made of, scattered once at random when the background
 * is made, so painting it again (a new resolution, the other orientation) gives the same picture.
 */
interface Plan {
  width: number;
  height: number;
  isPortrait: boolean;
  /** Width of a plane with its margins. */
  planeWidth: number;
  horizon: number;
  forestBase: number;
  bank: number;
  hotel: { x: number; y: number; w: number; h: number };
  windows: HotelWindow[];
  /** Air conditioners on the balconies: x, y. */
  aircons: number[];
  roofIcicles: number[];
  pylons: readonly number[];
  run: [number, number][];
  stars: { x: number; y: number; alpha: number; size: number }[];
  backCedars: Cedar[];
  frontCedars: Cedar[];
  chalets: { x: number; base: number; w: number; h: number; chimneyX: number; chimneyY: number }[];
  boulders: Boulder[];
  waterStones: Boulder[];
  door: { x: number; w: number };
  spout: { x: number; y: number };
  boom: { x: number; y: number };
  vend: { x: number; y: number; w: number; h: number };
  bathers: readonly Bather[];
  /** Lit windows a glow is laid over, every few of them. */
  glows: [number, number][];
  /** The vertical sign's top and its letters' cell, px. */
  signCell: number;
}

interface Flake {
  x: number;
  y: number;
  fall: number;
  size: number;
}

interface Puff {
  x: number;
  y: number;
  size: number;
  rise: number;
  phase: number;
}

/** A ring spreading on the water: from the spout (-1) or round a bather (its index). */
interface Ripple {
  source: number;
  age: number;
}

const X = (plan: Plan, share: number) => MARGIN + share * plan.width;

/** A ridge line from a sum of sines: smooth, mountain-like, the same every time. */
const ridgeY = (x: number, base: number, amp: number, seed: number) =>
  base -
  amp *
    (0.55 * Math.sin(x * 0.006 + seed) +
      0.3 * Math.sin(x * 0.017 + seed * 2.3) +
      0.15 * Math.sin(x * 0.041 + seed * 5.1));

const RIDGE_FAR_SEED = 1.3;
const RIDGE_NEAR_SEED = 4.1;
const nearRidge = (plan: Plan) => ({
  base: plan.horizon + plan.height * 0.03,
  amp: plan.height * 0.09,
});

/** The gondola's cable across the sky, sagging a little in the middle. */
const cableY = (plan: Plan, x: number) => {
  const { height: H, isPortrait: P, planeWidth } = plan;
  const a = H * 0.07;
  const b = H * (P ? 0.2 : 0.27);
  const u = (x + 40) / (planeWidth + 80);
  return a + (b - a) * u + Math.sin(u * Math.PI) * H * 0.04;
};

function makePlan(isPortrait: boolean): Plan {
  const P = isPortrait;
  const width = P ? COURT.HEIGHT : COURT.WIDTH;
  const height = P ? COURT.WIDTH : COURT.HEIGHT;
  const W = width;
  const H = height;
  const planeWidth = W + MARGIN * 2;
  const horizon = H * (P ? 0.32 : 0.4);
  const forestBase = H * (P ? 0.52 : 0.6);
  const bank = H * (P ? 0.56 : 0.64);
  const at = (share: number) => MARGIN + share * W;
  const hotelSize = P ? { w: 210, h: 220 } : { w: 236, h: 176 };
  const hotel = { x: at(P ? 0.04 : 0.025), y: bank - hotelSize.h + 6, ...hotelSize };

  const plan: Plan = {
    width,
    height,
    isPortrait,
    planeWidth,
    horizon,
    forestBase,
    bank,
    hotel,
    windows: [],
    aircons: [],
    roofIcicles: [],
    pylons: P ? [at(0.62), at(0.95)] : [at(0.6), at(0.9)],
    run: [],
    stars: [],
    backCedars: [],
    frontCedars: [],
    chalets: [],
    boulders: [],
    waterStones: [],
    door: { x: hotel.x + hotel.w * 0.42, w: hotel.w * 0.2 },
    spout: { x: at(P ? 0.8 : 0.78), y: bank - 20 },
    boom: { x: at(P ? 0.12 : 0.08), y: H - (P ? 44 : 40) },
    vend: { x: at(1) - (P ? 26 : 34), y: 0, w: P ? 50 : 56, h: P ? 100 : 104 },
    bathers: P ? BATHERS_PORTRAIT : BATHERS_LANDSCAPE,
    glows: [],
    signCell: P ? 22 : 24,
  };
  plan.vend.y = H - plan.vend.h + 6;

  for (let i = 0; i < 180; i++) {
    plan.stars.push({
      x: Math.random() * planeWidth,
      y: Math.random() * horizon * 0.8,
      alpha: 0.2 + Math.random() * 0.6,
      size: Math.random() > 0.93 ? 1.6 : 0.9,
    });
  }

  // The ski run down the near ridge, its lights lit as it is drawn
  const near = nearRidge(plan);
  const runTop = ridgeY(at(P ? 0.62 : 0.68), near.base, near.amp, RIDGE_NEAR_SEED) + 6;
  for (let k = 0; k <= 22; k++) {
    const u = k / 22;
    const x = at(P ? 0.55 : 0.62) + Math.sin(u * 7) * W * 0.04 + u * W * (P ? 0.25 : 0.22);
    plan.run.push([x, runTop + u * (forestBase - near.base + near.amp * 0.4)]);
  }

  for (let x = -10; x < planeWidth + 20; x += 16 + Math.random() * 18) {
    plan.backCedars.push({ x, height: H * (0.14 + Math.random() * 0.09) });
  }
  // The near cedars thin out over the court's middle and behind the hotel
  for (let x = -10; x < planeWidth + 20; x += 22 + Math.random() * 34) {
    const f = (x - MARGIN) / W;
    const calm = Math.exp(-(((f - 0.52) / 0.15) ** 2));
    if (Math.random() < calm * 0.85) continue;
    if (x > hotel.x - 20 && x < hotel.x + hotel.w + 10 && Math.random() < 0.7) continue;
    plan.frontCedars.push({ x, height: H * (0.2 + Math.random() * 0.14) * (1 - calm * 0.35) });
  }

  for (let k = 0; k < 3; k++) {
    const w = P ? 30 : 34;
    const h = P ? 22 : 24;
    const x = at(P ? 0.62 + k * 0.13 : 0.7 + k * 0.095);
    const base = forestBase - H * (0.004 + k * 0.012);
    plan.chalets.push({ x, base, w, h, chimneyX: x + w * 0.25 + 2.5, chimneyY: base - h * 1.22 });
  }

  // The hotel's floors: windows lit behind curtains of every color, a TV's blue, dark rooms
  const floors = P ? 7 : 5;
  const cols = P ? 6 : 8;
  const floorH = (hotel.h - 40) / floors;
  const colW = (hotel.w - 16) / cols;
  for (let f = 0; f < floors; f++) {
    const fy = hotel.y + 14 + f * floorH;
    for (let c = 0; c < cols; c++) {
      const r = Math.random();
      const win: HotelWindow = {
        x: hotel.x + 8 + c * colW,
        y: fy + 3,
        w: colW - 6,
        h: floorH - 9,
        kind: r > 0.45 ? 'lit' : r > 0.38 ? 'tv' : 'dark',
        curtain: CURTAINS[0],
        who: 'none',
      };
      if (win.kind === 'lit') {
        win.curtain = CURTAINS[Math.floor(Math.random() * CURTAINS.length)];
        const who = Math.random();
        win.who = who > 0.86 ? 'guest' : who > 0.8 ? 'monkey' : 'none';
        if (plan.windows.filter((w) => w.kind === 'lit').length % 5 === 0) {
          plan.glows.push([win.x + win.w / 2, win.y + win.h / 2]);
        }
      }
      plan.windows.push(win);
    }
    if (f < floors - 1 && Math.random() > 0.4) {
      plan.aircons.push(hotel.x + 10 + Math.random() * (hotel.w - 30), fy + floorH - 4);
    }
  }
  for (let ix = hotel.x; ix < hotel.x + hotel.w; ix += 4 + Math.random() * 5) {
    plan.roofIcicles.push(ix, 3 + Math.random() * 9);
  }

  // Boulders round the pool, big and small at an uneven pace, drifts of snow between them
  const boulder = (x: number, y: number, rw: number, rh: number, drift: boolean): Boulder => {
    const icicles: number[] = [];
    for (let ix = x - rw * 0.6; ix < x + rw * 0.6; ix += 5 + Math.random() * 6) {
      icicles.push(ix, 3 + Math.random() * 9);
    }
    return { x, y, rw, rh, icicles, drift };
  };
  for (let x = -20; x < planeWidth + 30;) {
    const big = Math.random() > 0.7;
    const rw = big ? 40 + Math.random() * 30 : 14 + Math.random() * 22;
    const rh = big ? 18 + Math.random() * 12 : 8 + Math.random() * 10;
    plan.boulders.push(
      boulder(x + rw, bank + rh * 0.25 + (big ? 2 : 0), rw, rh, Math.random() > 0.5),
    );
    x += rw * (1.2 + Math.random() * 1.3) + (Math.random() > 0.8 ? 30 : 0);
  }
  const stones: [number, number, number, number][] = P
    ? [
        [0.62, 0.84, 30, 16],
        [0.1, 0.66, 24, 12],
      ]
    : [
        [0.7, 0.86, 34, 17],
        [0.06, 0.73, 30, 14],
      ];
  for (const [fx, fy, rw, rh] of stones)
    plan.waterStones.push(boulder(at(fx), H * fy, rw, rh, false));

  return plan;
}

// ——— painting the still planes ———

const vgrad = (g: CanvasRenderingContext2D, y0: number, y1: number, stops: readonly string[]) => {
  const gradient = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
  return gradient;
};

/** A hex color at an alpha, for gradients' stops (built while painting, never per frame). */
const rgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/** Sky, stars, the horizon's glow, both ridges with their snow, the run, the pylons and cable. */
function paintSky(g: CanvasRenderingContext2D, plan: Plan): void {
  const { planeWidth: LW, height: H, horizon, forestBase } = plan;
  g.fillStyle = vgrad(g, 0, forestBase, PAL.SKY);
  g.fillRect(0, 0, LW, forestBase);
  g.fillStyle = '#e8e0ff';
  for (const star of plan.stars) {
    g.globalAlpha = star.alpha;
    g.fillRect(star.x, star.y, star.size, star.size);
  }
  g.globalAlpha = 1;
  const glow = g.createRadialGradient(LW * 0.6, horizon, 10, LW * 0.6, horizon, LW * 0.6);
  glow.addColorStop(0, rgba(PAL.HORIZON_GLOW, 0.45));
  glow.addColorStop(1, rgba(PAL.HORIZON_GLOW, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, LW, forestBase);

  const ridge = (base: number, amp: number, color: string, snow: string, seed: number) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, forestBase);
    for (let x = 0; x <= LW; x += 4) g.lineTo(x, ridgeY(x, base, amp, seed));
    g.lineTo(LW, forestBase);
    g.closePath();
    g.fill();
    // Snow down from the crest to a ragged line
    g.fillStyle = snow;
    g.beginPath();
    for (let x = 0; x <= LW; x += 4) g.lineTo(x, ridgeY(x, base, amp, seed));
    for (let x = LW; x >= 0; x -= 6) {
      const line = base - amp * 0.3 + Math.sin(x * 0.2) * 4 + Math.sin(x * 0.07) * 6;
      g.lineTo(x, Math.max(ridgeY(x, base, amp, seed), line));
    }
    g.closePath();
    g.fill();
    g.fillStyle = vgrad(g, base - amp * 0.2, base + amp, [
      rgba(PAL.FOG, 0),
      rgba(PAL.FOG, FOG_ALPHA * 1.2),
    ]);
    g.fillRect(0, base - amp * 0.2, LW, amp * 1.6);
  };
  ridge(horizon - H * 0.07, H * 0.13, PAL.RIDGE_FAR, PAL.SNOW_FAR, RIDGE_FAR_SEED);
  const near = nearRidge(plan);
  ridge(near.base, near.amp, PAL.RIDGE_NEAR, PAL.SNOW_NEAR, RIDGE_NEAR_SEED);

  // The run: a pale band down the near ridge (its lights are lit live)
  g.strokeStyle = rgba(PAL.SNOW_FAR, 0.5);
  g.lineWidth = 9;
  g.lineJoin = 'round';
  g.beginPath();
  plan.run.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();

  // The pylons, lattice steel, and the cable's two wires
  g.strokeStyle = '#120f26';
  g.fillStyle = '#120f26';
  g.lineWidth = 2;
  for (const px of plan.pylons) {
    const top = cableY(plan, px) - 4;
    const foot = ridgeY(px, near.base, near.amp, RIDGE_NEAR_SEED) + 10;
    g.beginPath();
    g.moveTo(px - 6, foot);
    g.lineTo(px - 2, top);
    g.moveTo(px + 6, foot);
    g.lineTo(px + 2, top);
    for (let y = top + 8; y < foot; y += 10) {
      g.moveTo(px - 2 - (y - top) * 0.06, y);
      g.lineTo(px + 2 + (y - top + 10) * 0.06, y + 10);
    }
    g.stroke();
    g.fillRect(px - 12, top - 2, 24, 4);
  }
  g.strokeStyle = '#0e0c20';
  g.lineWidth = 1.4;
  for (const dy of [0, 3]) {
    g.beginPath();
    for (let x = -40; x <= LW + 40; x += 10) g.lineTo(x, cableY(plan, x) + dy);
    g.stroke();
  }
}

/** A cedar's layered, drooping tiers: narrow and uneven, not a christmas tree. */
function paintCedar(
  g: CanvasRenderingContext2D,
  x: number,
  base: number,
  h: number,
  body: string,
  snow: string,
  shade: string,
): void {
  g.fillStyle = mixHexColors(body, '#000000', 0.2);
  g.fillRect(x - h * 0.012, base - h * 0.15, h * 0.024, h * 0.15);
  const tiers = 9;
  for (let k = 0; k < tiers; k++) {
    const ty = base - h * (0.12 + (k / tiers) * 0.86);
    const tw = (h * 0.15 * (1 - k / tiers) + h * 0.025) * (0.85 + ((k * 7) % 3) * 0.12);
    const th = h * 0.11;
    const lean = (((k * 13) % 5) - 2) * h * 0.006;
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(x - tw + lean, ty + th * 0.45);
    g.quadraticCurveTo(x - tw * 0.3, ty - th * 0.3, x, ty - th * 0.6);
    g.quadraticCurveTo(x + tw * 0.3, ty - th * 0.3, x + tw + lean, ty + th * 0.45);
    g.quadraticCurveTo(x, ty + th * 0.05, x - tw + lean, ty + th * 0.45);
    g.fill();
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(x - tw * 0.8 + lean, ty + th * 0.15);
    g.quadraticCurveTo(x - tw * 0.25, ty - th * 0.3, x, ty - th * 0.52);
    g.quadraticCurveTo(x + tw * 0.2, ty - th * 0.32, x + tw * 0.6, ty + th * 0.1);
    g.quadraticCurveTo(x, ty - th * 0.15, x - tw * 0.8 + lean, ty + th * 0.15);
    g.fill();
    g.fillStyle = snow;
    g.beginPath();
    g.moveTo(x - tw * 0.7 + lean, ty + th * 0.02);
    g.quadraticCurveTo(x - tw * 0.25, ty - th * 0.38, x - tw * 0.02, ty - th * 0.5);
    g.quadraticCurveTo(x + tw * 0.1, ty - th * 0.3, x + tw * 0.4, ty - th * 0.05);
    g.quadraticCurveTo(x, ty - th * 0.25, x - tw * 0.7 + lean, ty + th * 0.02);
    g.fill();
  }
}

/** Snowy cedars in two rows, the chalets between them, fog at their feet. */
function paintForest(g: CanvasRenderingContext2D, plan: Plan): void {
  const { planeWidth: LW, height: H, forestBase, bank } = plan;
  const backSnow = mixHexColors(PAL.FOREST_SNOW, PAL.FOG, 0.45);
  const backShade = mixHexColors(PAL.FOREST_SNOW_SHADE, PAL.FOG, 0.45);
  for (const cedar of plan.backCedars) {
    paintCedar(
      g,
      cedar.x,
      forestBase - H * 0.01,
      cedar.height,
      PAL.FOREST_BACK,
      backSnow,
      backShade,
    );
  }
  g.fillStyle = vgrad(g, forestBase - H * 0.12, forestBase, [
    rgba(PAL.FOG, 0),
    rgba(PAL.FOG, FOG_ALPHA),
  ]);
  g.fillRect(0, forestBase - H * 0.12, LW, H * 0.12);

  for (const { x, base, w, h } of plan.chalets) {
    g.fillStyle = '#2a1e1a';
    g.fillRect(x - w / 2, base - h * 0.55, w, h * 0.55);
    g.fillStyle = PAL.WINDOW_WARM;
    g.fillRect(x - w * 0.32, base - h * 0.42, w * 0.22, h * 0.22);
    g.fillRect(x + w * 0.1, base - h * 0.42, w * 0.22, h * 0.22);
    g.fillStyle = '#1a1210';
    g.beginPath();
    g.moveTo(x - w * 0.66, base - h * 0.5);
    g.lineTo(x, base - h * 1.25);
    g.lineTo(x + w * 0.66, base - h * 0.5);
    g.fill();
    g.fillStyle = PAL.FOREST_SNOW;
    g.beginPath();
    g.moveTo(x - w * 0.7, base - h * 0.52);
    g.lineTo(x, base - h * 1.32);
    g.lineTo(x + w * 0.7, base - h * 0.52);
    g.lineTo(x, base - h * 1.1);
    g.fill();
    // The gable's window, lit
    g.fillStyle = PAL.AMBER;
    g.beginPath();
    g.moveTo(x - w * 0.12, base - h * 0.62);
    g.lineTo(x, base - h * 0.9);
    g.lineTo(x + w * 0.12, base - h * 0.62);
    g.fill();
    g.fillStyle = '#3a2e2a';
    g.fillRect(x + w * 0.25, base - h * 1.2, 5, h * 0.4);
    g.fillStyle = PAL.FOREST_SNOW;
    g.fillRect(x + w * 0.24, base - h * 1.22, 7, 2);
  }

  for (const cedar of plan.frontCedars) {
    paintCedar(
      g,
      cedar.x,
      forestBase + H * 0.012,
      cedar.height,
      PAL.FOREST,
      PAL.FOREST_SNOW,
      PAL.FOREST_SNOW_SHADE,
    );
  }
  g.fillStyle = vgrad(g, forestBase - H * 0.05, bank, [
    rgba(PAL.FOG, 0),
    rgba(PAL.FOG, FOG_ALPHA * 0.8),
    rgba(PAL.FOG, 0.2),
  ]);
  g.fillRect(0, forestBase - H * 0.05, LW, bank - forestBase + H * 0.05);
}

/** A boulder with its snow cap, a highlight on the lit side and icicles under the cap. */
function paintBoulder(g: CanvasRenderingContext2D, b: Boulder): void {
  const { x, y, rw, rh } = b;
  const shade = g.createLinearGradient(0, y - rh, 0, y + rh * 0.4);
  shade.addColorStop(0, mixHexColors(PAL.ROCK, '#ffffff', 0.08));
  shade.addColorStop(1, PAL.ROCK_SHADE);
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(x - rw, y + rh * 0.3);
  g.bezierCurveTo(x - rw, y - rh * 0.6, x - rw * 0.4, y - rh, x, y - rh);
  g.bezierCurveTo(x + rw * 0.5, y - rh, x + rw, y - rh * 0.5, x + rw, y + rh * 0.3);
  g.closePath();
  g.fill();
  g.fillStyle = PAL.SNOW_SHADE;
  g.beginPath();
  g.ellipse(x, y - rh * 0.78, rw * 0.78, rh * 0.32, 0, Math.PI, TWO_PI);
  g.fill();
  g.fillStyle = PAL.SNOW;
  g.beginPath();
  g.ellipse(x - rw * 0.04, y - rh * 0.82, rw * 0.72, rh * 0.3, 0, Math.PI, TWO_PI);
  g.fill();
  g.fillStyle = PAL.SNOW_LIGHT;
  g.beginPath();
  g.ellipse(x + RIM_SIDE * rw * 0.3, y - rh * 0.98, rw * 0.28, rh * 0.08, 0, Math.PI, TWO_PI);
  g.fill();
  paintIcicles(g, b.icicles, y - rh * 0.72);
  if (b.drift) {
    g.fillStyle = PAL.SNOW;
    g.beginPath();
    g.ellipse(x + rw * 1.1, y - rh * 0.25 + 3, rw * 0.6, 4, 0, Math.PI, TWO_PI);
    g.fill();
  }
}

/** Icicles hanging from a line, given as pairs of x and length. */
function paintIcicles(g: CanvasRenderingContext2D, icicles: readonly number[], y: number): void {
  g.fillStyle = PAL.SNOW_LIGHT;
  g.globalAlpha = 0.8;
  g.beginPath();
  for (let i = 0; i < icicles.length; i += 2) {
    const x = icicles[i];
    g.moveTo(x - 1.2, y);
    g.lineTo(x + 1.2, y);
    g.lineTo(x, y + icicles[i + 1]);
  }
  g.fill();
  g.globalAlpha = 1;
}

/** The hotel and its sign's steel frame, the boulders, the bamboo spout and the water. */
function paintBank(g: CanvasRenderingContext2D, plan: Plan): void {
  const { planeWidth: LW, height: H, bank, hotel, door, spout } = plan;
  const { x: hx, y: hy, w: hw, h: hh } = plan.hotel;
  // Concrete, lit a little on its left, in shadow on its right
  g.fillStyle = PAL.BUILDING;
  g.fillRect(hx, hy, hw, hh);
  g.fillStyle = mixHexColors(PAL.BUILDING, '#ffffff', 0.06);
  g.fillRect(hx, hy, 6, hh);
  g.fillStyle = mixHexColors(PAL.BUILDING, '#000000', 0.3);
  g.fillRect(hx + hw - 8, hy, 8, hh);

  const ledge = mixHexColors(PAL.BUILDING, '#ffffff', 0.18);
  for (const win of plan.windows) {
    const { x, y, w, h } = win;
    if (win.kind === 'lit') {
      g.fillStyle = win.curtain;
      g.fillRect(x, y, w, h);
      // Curtains drawn to either side
      g.fillStyle = mixHexColors(win.curtain, '#7a4a20', 0.45);
      g.fillRect(x, y, w * 0.22, h);
      g.fillRect(x + w * 0.78, y, w * 0.22, h);
      if (win.who === 'guest') {
        g.fillStyle = '#2a1a22';
        g.beginPath();
        g.arc(x + w / 2, y + h * 0.42, h * 0.18, 0, TWO_PI);
        g.fill();
        g.fillRect(x + w / 2 - h * 0.26, y + h * 0.58, h * 0.52, h * 0.42);
      } else if (win.who === 'monkey') {
        g.fillStyle = '#5a5060';
        g.beginPath();
        g.arc(x + w / 2, y + h * 0.75, h * 0.26, Math.PI, TWO_PI);
        g.fill();
        g.fillStyle = '#c86a70';
        g.beginPath();
        g.arc(x + w / 2, y + h * 0.78, h * 0.14, Math.PI, TWO_PI);
        g.fill();
      }
    } else if (win.kind === 'tv') {
      g.fillStyle = '#4ad8ff';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#1a6a8a';
      g.fillRect(x + 2, y + h * 0.5, w - 4, h * 0.5);
    } else {
      g.fillStyle = mixHexColors(PAL.BUILDING, '#000000', 0.45);
      g.fillRect(x, y, w, h);
    }
    g.fillStyle = ledge;
    g.fillRect(x - 1, y + h, w + 2, 1.5);
  }

  // Balconies: a slab and railings along every floor but the top
  const floors = plan.isPortrait ? 7 : 5;
  const floorH = (hh - 40) / floors;
  for (let f = 0; f < floors; f++) {
    const fy = hy + 14 + f * floorH;
    g.fillStyle = mixHexColors(PAL.BUILDING, '#ffffff', 0.12);
    g.fillRect(hx + 4, fy + floorH - 3, hw - 8, 2);
    if (f === floors - 1) continue;
    const ry = fy + floorH - 4;
    g.fillStyle = mixHexColors(PAL.BUILDING, '#ffffff', 0.2);
    g.fillRect(hx + 2, ry, hw - 4, 2);
    g.fillStyle = mixHexColors(PAL.BUILDING, '#ffffff', 0.1);
    for (let rx = hx + 4; rx < hx + hw - 4; rx += 4) g.fillRect(rx, ry - 6, 1, 6);
    g.fillRect(hx + 2, ry - 7, hw - 4, 1);
  }
  g.strokeStyle = '#4a4e58';
  g.lineWidth = 1;
  for (let i = 0; i < plan.aircons.length; i += 2) {
    const ax = plan.aircons[i];
    const ry = plan.aircons[i + 1];
    g.fillStyle = '#8a8e9a';
    g.fillRect(ax, ry - 6, 10, 6);
    g.beginPath();
    g.arc(ax + 5, ry - 3, 2, 0, TWO_PI);
    g.stroke();
  }

  // The water tank on the roof
  const tank = hx + hw - 40;
  g.fillStyle = '#2a2640';
  g.fillRect(tank + 2, hy - 12, 2, 12);
  g.fillRect(tank + 18, hy - 12, 2, 12);
  g.fillRect(tank, hy - 26, 22, 14);
  g.fillStyle = PAL.SNOW;
  g.beginPath();
  g.ellipse(tank + 11, hy - 26, 12, 3, 0, Math.PI, TWO_PI);
  g.fill();

  // The entrance: a warm lobby under a red noren with ゆ on it, a snowy canopy
  g.fillStyle = PAL.WINDOW_WARM;
  g.fillRect(door.x, bank - 26, door.w, 22);
  g.fillStyle = '#a0222e';
  g.fillRect(door.x - 2, bank - 28, door.w + 4, 11);
  g.fillStyle = '#7a1822';
  for (let k = 1; k < 4; k++) g.fillRect(door.x - 2 + (k * (door.w + 4)) / 4, bank - 28, 1, 11);
  g.fillStyle = '#ffe8c8';
  g.font = `800 8px ${NOREN_FONT}`;
  g.textAlign = 'center';
  g.fillText('ゆ', door.x + door.w / 2, bank - 19);
  g.fillStyle = '#2a2244';
  g.fillRect(door.x - 14, bank - 36, door.w + 28, 7);
  g.fillStyle = PAL.SNOW;
  g.fillRect(door.x - 15, bank - 38, door.w + 30, 2);

  // Snow on the roof, icicles under it, and the sign's steel frame above
  g.beginPath();
  g.ellipse(hx + hw / 2, hy + 1, hw * 0.54, 7, 0, Math.PI, TWO_PI);
  g.fill();
  paintIcicles(g, plan.roofIcicles, hy + 1);
  const signY = hy - (plan.isPortrait ? 42 : 40);
  g.strokeStyle = '#100c20';
  g.lineWidth = 2;
  g.beginPath();
  for (let sx = hx + 14; sx < hx + hw - 10; sx += 18) {
    g.moveTo(sx, hy);
    g.lineTo(sx + 9, signY + 6);
    g.lineTo(sx + 18, hy);
  }
  g.moveTo(hx + 10, signY + 6);
  g.lineTo(hx + hw - 10, signY + 6);
  g.stroke();
  // The vertical sign's dark box on the corner, its brackets
  const vx = hotel.x + hotel.w + 2;
  const vy = hotel.y + 18;
  const cell = plan.signCell;
  g.fillStyle = '#120e24';
  g.fillRect(vx - 2, vy - 4, cell + 4, cell * 4 + 8);
  g.fillStyle = '#2a2448';
  g.fillRect(vx - 6, vy + 4, 4, 3);
  g.fillRect(vx - 6, vy + cell * 3, 4, 3);

  for (const b of plan.boulders) paintBoulder(g, b);

  // The bamboo spout on its prop
  g.lineCap = 'round';
  g.strokeStyle = '#6e8a3a';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(spout.x + 40, spout.y - 12);
  g.lineTo(spout.x - 4, spout.y);
  g.stroke();
  g.strokeStyle = '#a8c060';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(spout.x + 40, spout.y - 14);
  g.lineTo(spout.x - 4, spout.y - 2);
  g.stroke();
  g.strokeStyle = '#5a4030';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(spout.x + 14, spout.y - 4);
  g.lineTo(spout.x + 12, bank + 6);
  g.stroke();
  g.lineCap = 'butt';

  g.fillStyle = vgrad(g, bank, H, PAL.WATER);
  g.fillRect(0, bank + 6, LW, H - bank);
  g.fillStyle = PAL.SNOW_LIGHT;
  g.globalAlpha = 0.3;
  g.fillRect(0, bank + 6, LW, 1.5);
  g.globalAlpha = 1;
  for (const b of plan.waterStones) {
    paintBoulder(g, b);
    g.strokeStyle = PAL.SNOW_LIGHT;
    g.globalAlpha = 0.35;
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(b.x, b.y + b.rh * 0.3, b.rw * 1.08, b.rh * 0.28, 0, 0, TWO_PI);
    g.stroke();
    g.globalAlpha = 1;
  }
}

/** The near plane: corner rocks, the boombox on the left one, the vending machine on the right. */
function paintFront(g: CanvasRenderingContext2D, plan: Plan): void {
  const { height: H, isPortrait: P, boom, vend } = plan;
  const rockSnowShade = mixHexColors(PAL.SNOW_SHADE, '#000000', 0.35);
  const rockSnow = mixHexColors(PAL.SNOW, '#000000', 0.2);
  const cornerRock = (cx: number, cy: number, rw: number, rh: number) => {
    g.fillStyle = '#0d0c18';
    g.beginPath();
    g.ellipse(cx, cy, rw, rh, 0, Math.PI, TWO_PI);
    g.fill();
    g.fillStyle = rockSnowShade;
    g.beginPath();
    g.ellipse(cx, cy - rh * 0.82, rw * 0.82, rh * 0.26, 0, Math.PI, TWO_PI);
    g.fill();
    g.fillStyle = rockSnow;
    g.beginPath();
    g.ellipse(cx - 6, cy - rh * 0.86, rw * 0.75, rh * 0.22, 0, Math.PI, TWO_PI);
    g.fill();
  };

  // A cassette boombox: handle, deck with a tape in it, two speakers (their cones thump live)
  cornerRock(boom.x + 10, H + 14, P ? 90 : 110, P ? 50 : 48);
  g.fillStyle = '#2a2a34';
  g.fillRect(boom.x - 34, boom.y - 22, 68, 30);
  g.fillStyle = '#4a4a58';
  g.fillRect(boom.x - 34, boom.y - 22, 68, 3);
  g.strokeStyle = '#8a8a98';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(boom.x - 22, boom.y - 22);
  g.lineTo(boom.x - 18, boom.y - 34);
  g.lineTo(boom.x + 18, boom.y - 34);
  g.lineTo(boom.x + 22, boom.y - 22);
  g.stroke();
  g.fillStyle = '#14141c';
  g.fillRect(boom.x - 9, boom.y - 17, 18, 11);
  g.fillStyle = '#c8a050';
  g.fillRect(boom.x - 7, boom.y - 14, 14, 5);
  g.fillStyle = '#14141c';
  g.beginPath();
  g.arc(boom.x - 3, boom.y - 11.5, 1.6, 0, TWO_PI);
  g.arc(boom.x + 3, boom.y - 11.5, 1.6, 0, TWO_PI);
  g.fill();
  g.strokeStyle = '#6a6a78';
  g.lineWidth = 1.5;
  for (const side of [-1, 1]) {
    g.fillStyle = '#18181e';
    g.beginPath();
    g.arc(boom.x + side * 22, boom.y - 7, 10, 0, TWO_PI);
    g.fill();
    g.stroke();
  }
  g.fillStyle = mixHexColors(PAL.SNOW, '#000000', 0.15);
  g.beginPath();
  g.ellipse(boom.x, boom.y - 23, 30, 3, 0, Math.PI, TWO_PI);
  g.fill();

  // The vending machine: its lit window of cans, the slot, snow on top
  cornerRock(MARGIN + plan.width + 10, H + 16, P ? 80 : 120, 40);
  g.fillStyle = '#d0d4dc';
  g.fillRect(vend.x, vend.y, vend.w, vend.h);
  g.fillStyle = '#e8ecf2';
  g.fillRect(vend.x, vend.y, vend.w, 3);
  g.fillStyle = '#1c4a8a';
  g.fillRect(vend.x + 4, vend.y + 8, vend.w - 8, vend.h * 0.5);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      const x = vend.x + 7 + c * ((vend.w - 14) / 6);
      const y = vend.y + 12 + r * (vend.h * 0.12);
      g.fillStyle = CANS[(r * 2 + c) % CANS.length];
      g.fillRect(x, y, 4, 8);
      g.fillStyle = '#ff4040';
      g.fillRect(x + 1, y + 9, 2, 1.5);
    }
  }
  g.fillStyle = '#2a2e36';
  g.fillRect(vend.x + 6, vend.y + vend.h * 0.66, vend.w - 12, 8);
  g.fillStyle = '#14161c';
  g.fillRect(vend.x + 6, vend.y + vend.h - 22, vend.w - 12, 12);
  g.fillStyle = mixHexColors(PAL.SNOW, '#000000', 0.1);
  g.beginPath();
  g.ellipse(vend.x + vend.w / 2, vend.y, vend.w * 0.55, 5, 0, Math.PI, TWO_PI);
  g.fill();
}

const PLANES = {
  sky: { paint: paintSky, rows: (p: Plan) => [0, p.forestBase] },
  forest: { paint: paintForest, rows: (p: Plan) => [p.horizon - p.height * 0.12, p.bank] },
  bank: { paint: paintBank, rows: (p: Plan) => [p.hotel.y - 60, p.height] },
  front: { paint: paintFront, rows: (p: Plan) => [p.vend.y - 8, p.height] },
} as const;
type PlaneId = keyof typeof PLANES;
const PLANE_IDS = Object.keys(PLANES) as PlaneId[];

/** A still plane as painted at one resolution, or null where no canvas could be had. */
interface CachedPlane {
  canvas: HTMLCanvasElement;
  top: number;
  height: number;
  scale: number;
}

/** A soft round glow, painted once: neon halos, lamps, steam, near snowflakes. */
interface GlowSprite {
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

function newCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas.getContext('2d') ? canvas : null;
}

/** The background's scale in canvas pixels per game unit, from the transform it is drawn under. */
function scaleOf(ctx: CanvasRenderingContext2D): number {
  const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  if (!transform || typeof transform.a !== 'number') return 1;
  return clamp(Math.round(Math.hypot(transform.a, transform.b) * 100) / 100, 0.25, MAX_CACHE_SCALE);
}

// ——— the macaques ———

interface Pose {
  mood: Mood;
  startle: number;
  lookX: number;
  lookY: number;
  snow: number;
  towel: boolean;
  seed: number;
}

/**
 * A macaque to its shoulders in unit size (its head's radius), at (0, 0): a fluffy head with
 * sideburns, a heart-shaped red face, its mood in the brows, eyes and mouth, eyes on the ball,
 * a towel or snow on its head, rim light on the sign's side.
 */
function paintMacaque(
  g: CanvasRenderingContext2D,
  face: CanvasGradient,
  pose: Pose,
  s: number,
): void {
  const hair = 1 / s; // one pixel, in units
  g.fillStyle = PAL.FUR_DARK;
  g.beginPath();
  g.ellipse(0, 1.05, 1.6, 0.95, 0, Math.PI, TWO_PI);
  g.fill();
  g.fillStyle = PAL.FUR;
  g.beginPath();
  g.ellipse(0, 0.95, 1.35, 0.62, 0, Math.PI, TWO_PI);
  g.fill();
  // A flatter crown, cheeks flaring into sideburns below the eyes, a tufted edge
  g.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * TWO_PI;
    const down = Math.max(0, Math.sin(a));
    const r =
      1 +
      0.035 * Math.sin(a * 13 + pose.seed) +
      0.03 * Math.sin(a * 7) +
      0.07 * Math.abs(Math.cos(a)) ** 3 * (0.3 + down);
    const px = Math.cos(a) * r * 1.02;
    const py = Math.sin(a) * r * (a > Math.PI ? 0.86 : 1.02);
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.fill();
  g.lineCap = 'round';
  g.strokeStyle = FUR_LIGHT;
  g.lineWidth = Math.max(hair, 0.06);
  g.globalAlpha = 0.5;
  g.beginPath();
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const bx = side * 0.86;
      const by = 0.05 + k * 0.14;
      g.moveTo(bx, by);
      g.lineTo(bx + side * 0.12, by + 0.08);
    }
  }
  g.stroke();
  // A soft parting on the crown, the way macaque fur lies
  g.strokeStyle = FUR_SHADE;
  g.lineWidth = Math.max(hair, 0.04);
  g.globalAlpha = 0.35;
  g.beginPath();
  g.moveTo(-0.25, -0.7);
  g.quadraticCurveTo(0, -0.6, 0.25, -0.7);
  g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = '#000000';
  g.globalAlpha = 0.18;
  g.beginPath();
  g.ellipse(0, 0.5, 0.98, 0.48, 0, 0, Math.PI);
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = FUR_STRAND;
  g.lineWidth = Math.max(hair, 0.04);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (0.95 + (i / 13) * 1.1);
    g.moveTo(Math.cos(a) * 0.78, Math.sin(a) * 0.78);
    g.lineTo(Math.cos(a + 0.08) * 1.02, Math.sin(a + 0.08) * 1.02);
  }
  g.stroke();

  g.fillStyle = face;
  g.beginPath();
  g.moveTo(0, 0.7);
  g.bezierCurveTo(-0.74, 0.45, -0.8, -0.36, -0.3, -0.44);
  g.quadraticCurveTo(0, -0.32, 0.3, -0.44);
  g.bezierCurveTo(0.8, -0.36, 0.74, 0.45, 0, 0.7);
  g.fill();

  const { mood, startle } = pose;
  const isStartled = startle > 0.3;
  g.strokeStyle = 'rgba(80, 24, 32, 0.7)';
  g.lineWidth = Math.max(hair, 0.07);
  g.beginPath();
  for (const side of [-1, 1]) {
    if (mood === 'grumpy') {
      g.moveTo(side * 0.42, -0.24);
      g.lineTo(side * 0.1, -0.14);
    } else if (isStartled) {
      g.moveTo(
        side * 0.26 + 0.2 * Math.cos(Math.PI * 1.15),
        -0.08 + 0.2 * Math.sin(Math.PI * 1.15),
      );
      g.arc(side * 0.26, -0.08, 0.2, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      g.moveTo(side * 0.26 + 0.2 * Math.cos(Math.PI * 1.2), -0.02 + 0.2 * Math.sin(Math.PI * 1.2));
      g.arc(side * 0.26, -0.02, 0.2, Math.PI * 1.2, Math.PI * 1.8);
    }
  }
  g.stroke();

  for (const side of [-1, 1]) {
    const ex = side * 0.26;
    const ey = -0.04;
    if (mood === 'sleep' && !isStartled) {
      g.strokeStyle = '#3a1418';
      g.lineWidth = Math.max(hair, 0.06);
      g.beginPath();
      g.arc(ex, ey - 0.02, 0.1, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
      continue;
    }
    const open = (0.085 + startle * 0.08) * (mood === 'grumpy' ? 0.7 : 1);
    g.fillStyle = '#f4e8d8';
    g.beginPath();
    g.ellipse(ex, ey, 0.14, open, 0, 0, TWO_PI);
    g.fill();
    const pupil = 0.075 - startle * 0.025;
    const px = ex + pose.lookX * 0.055;
    g.fillStyle = '#2a1410';
    g.beginPath();
    g.arc(px, ey + pose.lookY * open * 0.4, pupil, 0, TWO_PI);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(px - pupil * 0.35, ey - pupil * 0.35, pupil * 0.3, 0, TWO_PI);
    g.fill();
  }

  g.fillStyle = '#6a2028';
  g.beginPath();
  g.arc(-0.06, 0.22, 0.035, 0, TWO_PI);
  g.arc(0.06, 0.22, 0.035, 0, TWO_PI);
  g.fill();
  g.strokeStyle = '#6a2028';
  g.lineWidth = Math.max(hair, 0.05);
  g.beginPath();
  if (isStartled) {
    g.fillStyle = '#5a1820';
    g.ellipse(0, 0.42, 0.08, 0.1, 0, 0, TWO_PI);
    g.fill();
  } else if (mood === 'grumpy') {
    g.arc(0, 0.52, 0.14, Math.PI * 1.2, Math.PI * 1.8);
    g.stroke();
  } else if (mood === 'sleep') {
    g.arc(0, 0.36, 0.08, 0.2, Math.PI - 0.2);
    g.stroke();
  } else {
    g.arc(0, 0.3, 0.14, Math.PI * 0.25, Math.PI * 0.75);
    g.stroke();
  }

  // A folded towel on the head, as every bather in an onsen wears it
  if (pose.towel) {
    g.save();
    g.translate(0.08, -0.86);
    g.rotate(-0.12);
    g.fillStyle = '#d88aa8';
    g.beginPath();
    g.roundRect(-0.48, -0.16, 0.96, 0.3, 0.08);
    g.fill();
    g.fillStyle = '#f2b8cc';
    g.fillRect(-0.46, -0.12, 0.92, 0.06);
    g.fillRect(-0.46, 0.02, 0.92, 0.05);
    g.fillStyle = 'rgba(80, 20, 40, 0.35)';
    g.fillRect(-0.48, 0.1, 0.96, 0.04);
    g.restore();
  } else if (pose.snow > 0) {
    g.fillStyle = PAL.SNOW_SHADE;
    g.beginPath();
    g.ellipse(0, -0.88, 0.5 + pose.snow * 0.2, 0.18 + pose.snow * 0.1, 0, Math.PI, TWO_PI);
    g.fill();
    g.fillStyle = PAL.SNOW;
    g.beginPath();
    g.ellipse(-0.04, -0.92, 0.44 + pose.snow * 0.18, 0.15 + pose.snow * 0.1, 0, Math.PI, TWO_PI);
    g.fill();
  }

  g.strokeStyle = PAL.RIM_LIGHT;
  g.globalAlpha = 0.55;
  g.lineWidth = Math.max(hair * 1.2, 0.07);
  g.beginPath();
  g.arc(0, 0, 1.03, Math.PI + 0.3, Math.PI + 1.3);
  g.stroke();
  g.globalAlpha = 1;
}

const FUR_LIGHT = mixHexColors(PAL.FUR, '#ffffff', 0.12);
const FUR_STRAND = mixHexColors(PAL.FUR, '#ffffff', 0.1);
const FUR_SHADE = mixHexColors(PAL.FUR, '#000000', 0.18);

const newFlake = (fall: readonly [number, number], size: readonly [number, number]): Flake => ({
  x: Math.random(),
  y: Math.random(),
  fall: randomRange(fall[0], fall[1]),
  size: randomRange(size[0], size[1]),
});

/**
 * The onsen resort of the 80s at night: the hotel's neon over a steaming spring, macaques in it
 * watching the ball, a gondola across the stars.
 */
export class OnsenBackground implements Background {
  public readonly scene = 'onsen';
  public readonly overlayTint = 0.2;

  private readonly plans = [makePlan(false), makePlan(true)] as const;
  private readonly snowFar = Array.from({ length: SNOW_FAR.COUNT }, () =>
    newFlake(SNOW_FAR.FALL, SNOW_FAR.SIZE),
  );
  private readonly snowNear = Array.from({ length: SNOW_NEAR.COUNT }, () =>
    newFlake(SNOW_NEAR.FALL, SNOW_NEAR.SIZE),
  );
  private readonly steam: Puff[] = Array.from({ length: STEAM.COUNT }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 0.5 + Math.random(),
    rise: 0.4 + Math.random() * 0.6,
    phase: Math.random() * TWO_PI,
  }));
  private readonly gondolas = Array.from({ length: GONDOLAS.COUNT }, (_, i) => i / GONDOLAS.COUNT);
  private readonly ripples: Ripple[] = Array.from({ length: RIPPLES.COUNT }, () => ({
    source: -1,
    age: RIPPLES.LIFE,
  }));
  private nextRipple = 0;
  private readonly pose: Pose = {
    mood: 'calm',
    startle: 0,
    lookX: 0,
    lookY: 0,
    snow: 0,
    towel: false,
    seed: 0,
  };

  private beat = 0;
  private lastPulse = 0;
  private clock = 0;
  private startle = 0;
  private wake = 0;
  /** Seconds into the young one's dive, or -1 when it isn't diving. */
  private dive = -1;
  private flash = 0;
  /** Where the bathers look and the view leans: the ball, eased, in court units. */
  private readonly look = { x: COURT.WIDTH / 2, y: COURT.HEIGHT / 2 };
  private lean = 0;

  private readonly cache = new Map<string, CachedPlane | null>();
  private cacheKey = '';
  private readonly glows = {
    amber: this.newGlow('255, 176, 84', 0.9),
    pink: this.newGlow('255, 79, 168', 0.9),
    cyan: this.newGlow('63, 240, 255', 0.9),
    steam: this.newGlow('200, 180, 240', 1),
    flake: this.newGlow('230, 232, 248', 0.9),
  };
  private readonly signs: SignSprite[] = [];
  /** Whether there are canvases to paint into at all (none in the tests). */
  private readonly canPaint = newCanvas(1, 1) !== null;
  private face: { ctx: CanvasRenderingContext2D; gradient: CanvasGradient } | null = null;

  private newGlow(rgb: string, core: number): GlowSprite {
    return { rgb, core, canvas: null, gradient: null };
  }

  public triggerDrop(): void {
    this.startle = 1;
    this.wake = STARTLE.WAKE;
    this.dive = 0;
    this.flash = 1;
  }

  /** A goal: the bathers flinch, the sleeper wakes, the baby ducks behind its mother. */
  public onGoal(): void {
    this.startle = 1;
    this.wake = STARTLE.WAKE;
  }

  public advance(dt: number, pulse: number, heat: number, ball: BackdropBall = null): void {
    this.clock += dt;
    if (pulse > BEAT.ON && this.lastPulse <= BEAT.OFF) this.onBeat();
    this.lastPulse = pulse;

    for (const f of this.snowFar) {
      f.y += f.fall * dt;
      if (f.y > 1) f.y -= 1.02;
    }
    for (const f of this.snowNear) {
      f.y += f.fall * dt * (1 + heat * 0.4);
      f.x -= dt * 0.006;
      if (f.y > 1.05) {
        f.y -= 1.1;
        // A new place across, golden-ratio apart, so no randomness is needed after creation
        f.x = (f.x + 0.618) % 1;
      }
      if (f.x < 0) f.x += 1;
    }
    for (const p of this.steam) {
      p.y += dt * STEAM.RISE * p.rise * (1 + heat * 1.4);
      if (p.y > 1) {
        p.y -= 1;
        p.x = (p.x + 0.618) % 1;
      }
    }
    for (let i = 0; i < this.gondolas.length; i++) {
      this.gondolas[i] = (this.gondolas[i] + dt * GONDOLAS.SPEED * (1 + heat)) % 1;
    }
    for (const ripple of this.ripples) ripple.age += dt;

    this.startle = Math.max(0, this.startle - dt * STARTLE.FADE);
    this.wake = Math.max(0, this.wake - dt);
    this.flash = Math.max(0, this.flash - dt * FLASH_FADE);
    if (this.dive >= 0) {
      this.dive += dt;
      if (this.dive > DIVE.END) this.dive = -1;
    }

    // The eyes and the view follow the ball, eased so a serve's jump to the middle glides
    const ease = 1 - Math.exp(-VIEW.EASE * dt);
    const targetX = ball?.drawX ?? COURT.WIDTH / 2;
    const targetY = ball?.drawY ?? COURT.HEIGHT / 2;
    this.look.x += (targetX - this.look.x) * ease;
    this.look.y += (targetY - this.look.y) * ease;
    const lean = ball ? (ball.drawX / COURT.WIDTH - 0.5) * 2 : 0;
    this.lean += (lean - this.lean) * ease;
  }

  /** On a beat: the spout drips a ring every other beat, and one bather in turn stirs the water. */
  private onBeat(): void {
    this.beat++;
    if (this.beat % 2 === 0) this.addRipple(-1);
    this.addRipple(this.beat % BATHERS_LANDSCAPE.length);
  }

  /** Starts a ring in the oldest slot; where it spreads, each orientation says as it draws. */
  private addRipple(source: number): void {
    const ripple = this.ripples[this.nextRipple];
    this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
    ripple.source = source;
    ripple.age = 0;
  }

  public render(frame: BackgroundFrame): void {
    const { ctx, time, pulse, climax, celebration, laserIntensity, isRotated, spectrum } = frame;
    const heat = Math.max(climax, celebration);
    const lights = LIGHT_INTENSITY_FLOOR + (1 - LIGHT_INTENSITY_FLOOR) * laserIntensity;
    const neon = clamp(0.6 + pulse * 0.35 + heat * 0.25 + this.flash * 0.6, 0, 1.4);
    const plan = this.plans[isRotated ? 1 : 0];
    const scale = scaleOf(ctx);
    this.prepareCache(isRotated, scale);

    ctx.save();
    if (isRotated) {
      ctx.translate(COURT.WIDTH / 2, COURT.HEIGHT / 2);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-plan.width / 2, -plan.height / 2);
    }
    const { width: W, height: H, bank, hotel, door, boom, vend, planeWidth: LW } = plan;
    // The view drifts slowly and leans toward the ball; nearer planes move more
    const cam = Math.sin(time * VIEW.DRIFT_RATE) * VIEW.DRIFT + this.lean * VIEW.LEAN;
    const off = (depth: number) => -MARGIN + cam * depth;
    // The ball, eased, in this orientation's frame (the stage turns a quarter for a phone upright)
    const ballX = isRotated ? this.look.y : this.look.x;
    const ballY = isRotated ? COURT.WIDTH - this.look.x : this.look.y;

    const sky = off(DEPTH.SKY);
    this.drawPlane(ctx, 'sky', plan, sky);
    // The run's lights chasing down the slope, a step on every beat
    const phase = this.beat * 2 + Math.floor((((this.clock * BPM_FALLBACK) / 60) % 1) * 2);
    ctx.fillStyle = PAL.AMBER;
    for (let i = 0; i < plan.run.length; i++) {
      const [x, y] = plan.run[i];
      const isOn = (((i - phase) % 6) + 6) % 6 === 0;
      ctx.globalAlpha = isOn ? 0.9 : 0.32;
      ctx.fillRect(sky + x - 1, y - 1, 2.4, 2.4);
      if (isOn) this.stamp(ctx, this.glows.amber, sky + x, y, 9 * NEON_GLOW, 0.5, true);
    }
    ctx.globalAlpha = 1;
    // Pylons' warning lights blinking in turn, gondolas gliding with neon windows
    for (let i = 0; i < plan.pylons.length; i++) {
      const px = plan.pylons[i];
      const on = (this.beat + i) % 2 ? 1 : 0.2;
      ctx.globalAlpha = on;
      ctx.fillStyle = '#ff4040';
      ctx.fillRect(sky + px - 1.5, cableY(plan, px) - 9, 3, 3);
      ctx.globalAlpha = 1;
      this.stamp(ctx, this.glows.pink, sky + px, cableY(plan, px) - 8, 10, 0.5 * on, true);
    }
    for (let i = 0; i < this.gondolas.length; i++) {
      const lx = -40 + this.gondolas[i] * (LW + 80);
      const x = sky + lx;
      const y = cableY(plan, lx) + 2;
      const isCyan = i % 2 === 1;
      ctx.strokeStyle = '#0e0c20';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 10);
      ctx.stroke();
      ctx.fillStyle = '#1c1a34';
      ctx.beginPath();
      ctx.roundRect(x - 10, y + 10, 20, 16, 4);
      ctx.fill();
      ctx.fillStyle = isCyan ? PAL.CYAN : PAL.RIM_LIGHT;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x - 7, y + 13, 6, 6);
      ctx.fillRect(x + 1, y + 13, 6, 6);
      ctx.globalAlpha = 1;
      const glow = isCyan ? this.glows.cyan : this.glows.pink;
      this.stamp(ctx, glow, x, y + 17, 18 * NEON_GLOW, 0.35 + pulse * 0.15, true);
    }

    const forest = off(DEPTH.FOREST);
    this.drawPlane(ctx, 'forest', plan, forest);
    // The chalets' warm windows and the smoke from their chimneys
    for (const c of plan.chalets) {
      this.stamp(ctx, this.glows.amber, forest + c.x, c.base - c.h * 0.4, 26, 0.3 * lights, true);
      for (let k = 0; k < 5; k++) {
        const p = (time * 0.12 + k / 5) % 1;
        const x = forest + c.chimneyX + Math.sin(time + k) * 3 + p * 14;
        this.stamp(
          ctx,
          this.glows.steam,
          x,
          c.chimneyY - p * 40,
          4 + p * 10,
          0.22 * (1 - p),
          false,
        );
      }
    }
    ctx.fillStyle = PAL.FOREST_SNOW;
    ctx.globalAlpha = 0.6;
    for (const f of this.snowFar) {
      const x = forest + f.x * LW + Math.sin(time * 0.8 + f.x * 20) * 4;
      ctx.fillRect(x, f.y * H, f.size, f.size);
    }
    ctx.globalAlpha = 1;

    const b = off(DEPTH.BANK);
    this.drawPlane(ctx, 'bank', plan, b);
    for (const [x, y] of plan.glows)
      this.stamp(ctx, this.glows.amber, b + x, y, 14, 0.18 * lights, true);
    // The big neon: ONSEN ♨ in pink on the roof, オンセン in cyan down the corner, a letter at a time
    const signX = b + hotel.x + hotel.w / 2;
    const signY = hotel.y - (plan.isPortrait ? 24 : 22);
    this.neonText(
      ctx,
      0,
      SIGN_TEXT,
      signX,
      signY,
      plan.isPortrait ? 26 : 30,
      PAL.PINK,
      this.glows.pink,
      neon,
      scale,
    );
    const vx = b + hotel.x + hotel.w + 2;
    const vy = hotel.y + 18;
    const cell = plan.signCell;
    for (let k = 0; k < SIGN_LETTERS.length; k++) {
      const a = neon * (k === this.beat % SIGN_LETTERS.length ? 1 : 0.8);
      this.neonText(
        ctx,
        1 + k,
        SIGN_LETTERS[k],
        vx + cell / 2,
        vy + cell * k + cell / 2,
        cell * 0.78,
        PAL.CYAN,
        this.glows.cyan,
        a,
        scale,
      );
    }
    // Bulbs round the entrance's canopy, chasing on the beat
    ctx.fillStyle = '#ffe0a0';
    for (let k = 0; k < 9; k++) {
      const x = b + door.x - 12 + (k / 8) * (door.w + 24);
      const isOn = (k + this.beat) % 3 === 0;
      ctx.globalAlpha = isOn ? 1 : 0.35;
      ctx.beginPath();
      ctx.arc(x, bank - 32, 1.6, 0, TWO_PI);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (isOn) this.stamp(ctx, this.glows.amber, x, bank - 32, 7, 0.6, true);
    }
    const bathers = off(DEPTH.BATHERS);
    this.renderWater(ctx, plan, b, bathers, time, neon, lights);
    this.renderBathers(ctx, plan, bathers, time, pulse, neon, ballX, ballY);
    // Steam over the water, thinner over the court's middle, pink near the sign
    const steam = off(DEPTH.STEAM);
    const steamScale = plan.isPortrait ? 0.85 : 1;
    for (const p of this.steam) {
      const x = steam + p.x * LW + Math.sin(time * 0.5 + p.phase) * STEAM.SWAY;
      const y = H + 20 - p.y * (H - bank + H * 0.2);
      const centre = 1 - 0.85 * Math.exp(-(((x / W - 0.5) / 0.17) ** 2));
      const a = (STEAM.ALPHA + heat * STEAM.HOT_ALPHA) * Math.sin(p.y * Math.PI) * centre;
      this.stamp(ctx, this.glows.steam, x, y, (40 + p.size * 46) * steamScale, a, false);
      // Pink only where the sign's light reaches
      const nearSign = Math.exp(-(((x - signX) / 160) ** 2));
      if (nearSign > 0.1) {
        this.stamp(ctx, this.glows.pink, x, y, 40 + p.size * 30, a * nearSign * neon * 0.8, true);
      }
    }

    // The near plane: the boombox thumping to the music, the vending machine's light
    const front = off(DEPTH.FRONT);
    this.drawPlane(ctx, 'front', plan, front);
    ctx.fillStyle = '#3a3a46';
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const cx = front + boom.x + side * 22;
      ctx.moveTo(cx + 6 + pulse * 1.8, boom.y - 7);
      ctx.arc(cx, boom.y - 7, 6 + pulse * 1.8, 0, TWO_PI);
    }
    ctx.fill();
    ctx.fillStyle = '#0c0c12';
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const cx = front + boom.x + side * 22;
      ctx.moveTo(cx + 2.2, boom.y - 7);
      ctx.arc(cx, boom.y - 7, 2.2, 0, TWO_PI);
    }
    ctx.fill();
    // Its level meter, from the music's spectrum
    for (let k = 0; k < 5; k++) {
      const level = 0.3 + 0.7 * spectrum.getBarLevel(k, 5, time) * (0.5 + pulse * 0.5);
      ctx.fillStyle = k < 3 ? '#3aff8a' : '#ff4a4a';
      ctx.fillRect(front + boom.x - 8 + k * 3.4, boom.y + 1, 2.4, -level * 6);
    }
    this.stamp(
      ctx,
      this.glows.cyan,
      front + vend.x + vend.w / 2,
      vend.y + vend.h * 0.35,
      70,
      0.22 + lights * 0.1,
      true,
    );
    const flakes = off(DEPTH.FLAKES);
    for (const f of this.snowNear) {
      const x = flakes + f.x * LW + Math.sin(time * 1.1 + f.x * 9) * 10;
      this.stamp(ctx, this.glows.flake, x, f.y * H, f.size, 0.5, false);
    }

    if (this.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.flash * 0.12;
      ctx.fillStyle = PAL.PINK;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    // The heat warms the whole night pink
    if (heat > 0.01) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = heat * 0.3;
      ctx.fillStyle = '#ff6a8a';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** The bank mirrored in the water in wavering slices, the lights' streaks, rings, the spout. */
  private renderWater(
    ctx: CanvasRenderingContext2D,
    plan: Plan,
    b: number,
    bathers: number,
    time: number,
    neon: number,
    lights: number,
  ): void {
    const { width: W, height: H, bank, horizon, hotel, door, spout, planeWidth: LW } = plan;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bank + 7, W, H - bank - 7);
    ctx.clip();
    const cached = this.cache.get(`bank|${plan.isPortrait}`);
    if (cached) {
      ctx.globalAlpha = 0.12;
      const slices = 12;
      const sliceH = ((bank - horizon + 20) * 0.7) / slices;
      for (let i = 0; i < slices; i++) {
        const from = bank - (i + 1) * sliceH;
        const to = bank + 7 + i * sliceH * 0.9;
        const wobble = Math.sin(time * 1.4 + i * 0.8) * (1 + i * 0.35);
        const s = cached.scale;
        ctx.drawImage(
          cached.canvas,
          0,
          (from - cached.top) * s,
          LW * s,
          sliceH * s,
          b + wobble,
          to,
          LW,
          sliceH * 0.9,
        );
      }
      ctx.globalAlpha = 1;
    }
    const neonA = Math.min(1, neon);
    this.streak(ctx, plan, b + hotel.x + hotel.w / 2, PAL.PINK, 0.45 * neonA, 60, time);
    this.streak(
      ctx,
      plan,
      b + hotel.x + hotel.w + 2 + plan.signCell / 2,
      PAL.CYAN,
      0.3 * neonA,
      18,
      time,
    );
    this.streak(ctx, plan, b + door.x + door.w / 2, PAL.WINDOW_WARM, 0.3 * lights, 16, time);
    ctx.restore();

    ctx.strokeStyle = PAL.SNOW_LIGHT;
    ctx.lineWidth = 1;
    for (const r of this.ripples) {
      if (r.age >= RIPPLES.LIFE) continue;
      const k = r.age / RIPPLES.LIFE;
      const bather = r.source >= 0 ? plan.bathers[r.source] : null;
      const x = bather ? bathers + X(plan, bather.x) : b + spout.x - 16;
      const y = bather ? H * bather.y + bather.size * 0.8 : bank + 18;
      const wide = bather ? bather.size * 1.3 : 6;
      ctx.globalAlpha = 0.35 * (1 - k);
      ctx.beginPath();
      ctx.ellipse(x, y, wide + k * 30, 2 + k * 6, 0, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#e0f0ff';
    ctx.lineWidth = 2.4;
    ctx.setLineDash(WATER_DASH);
    ctx.lineDashOffset = -this.clock * 60;
    ctx.beginPath();
    ctx.moveTo(b + spout.x - 4, spout.y);
    ctx.quadraticCurveTo(b + spout.x - 14, spout.y + 4, b + spout.x - 16, bank + 16);
    ctx.stroke();
    ctx.setLineDash(NO_DASH);
    ctx.globalAlpha = 1;
  }

  /** A light's streak down the water, made of short wavering strokes. */
  private streak(
    ctx: CanvasRenderingContext2D,
    plan: Plan,
    x: number,
    color: string,
    alpha: number,
    width: number,
    time: number,
  ): void {
    const { bank, height: H } = plan;
    ctx.fillStyle = color;
    for (let y = bank + 10; y < H; y += 4) {
      const k = (y - bank) / (H - bank);
      const w = width * (0.6 + k) * (0.6 + 0.4 * Math.sin(y * 0.5 + time * 3));
      ctx.globalAlpha = alpha * (1 - k * 0.7);
      ctx.fillRect(x - w / 2 + Math.sin(y * 0.3 + time * 2) * 3, y, w, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  /** The macaques in the spring: each its own way, all with their eyes on the ball. */
  private renderBathers(
    ctx: CanvasRenderingContext2D,
    plan: Plan,
    offset: number,
    time: number,
    pulse: number,
    neon: number,
    ballX: number,
    ballY: number,
  ): void {
    const { width: W, height: H } = plan;
    const face = this.faceGradient(ctx);
    const startle = this.startle;
    for (let i = 0; i < plan.bathers.length; i++) {
      const m = plan.bathers[i];
      const s = m.size;
      const mx = offset + X(plan, m.x);
      const waterLine = H * m.y + s * 0.85;
      let my = H * m.y + Math.sin(time * 1.6 + i) * 1.2 + pulse * 1.2 - startle * s * 0.12;
      if (m.diver && this.dive >= 0) {
        my += clamp(this.dive / DIVE.DOWN, 0, 1) * s * 2.4;
        my -= clamp((this.dive - DIVE.UP_FROM) / DIVE.UP, 0, 1) * s * 2.4;
      }
      const mood: Mood = m.mood === 'sleep' && this.wake > 0 ? 'calm' : m.mood;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, waterLine);
      ctx.clip();
      if (m.baby) {
        // The baby clinging on its mother's shoulder ducks down behind her on a goal
        const bx = mx + s * 1.05;
        const by = my - s * 0.35 + startle * s * 0.5;
        this.drawMacaque(
          ctx,
          face,
          bx,
          by,
          s * 0.46,
          'calm',
          startle * 0.6,
          0,
          false,
          m.seed + 3,
          ballX,
          ballY,
        );
      }
      this.drawMacaque(
        ctx,
        face,
        mx,
        my,
        s,
        mood,
        mood === 'sleep' ? 0 : startle * 0.6,
        m.snow,
        !!m.towel,
        m.seed,
        ballX,
        ballY,
      );
      // Arms: fur from the shoulders to the water, hands at the end
      const shoulder = my + s * 0.75;
      if (m.baby) {
        this.arm(ctx, s, mx + s * 0.9, shoulder, mx + s * 1.25, my - s * 0.05 + startle * s * 0.4);
        this.arm(ctx, s, mx - s * 0.9, shoulder, mx - s * 0.55, waterLine - s * 0.1);
      } else if (m.lean) {
        this.arm(ctx, s, mx + s * 0.9, shoulder, mx + s * 1.7, shoulder - s * 0.25);
        this.arm(ctx, s, mx + s * 0.6, shoulder + s * 0.1, mx + s * 1.45, shoulder - s * 0.05);
      } else if (!m.diver || this.dive < 0) {
        this.arm(ctx, s, mx - s * 0.85, shoulder, mx - s * 0.3, waterLine - s * 0.12);
        this.arm(ctx, s, mx + s * 0.85, shoulder, mx + s * 0.3, waterLine - s * 0.12);
      }
      ctx.restore();

      ctx.strokeStyle = PAL.SNOW_LIGHT;
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(mx, waterLine, s * 1.55, s * 0.2, 0, 0, TWO_PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
      this.stamp(
        ctx,
        this.glows.pink,
        mx - s * 0.6,
        my - s * 0.3,
        s * 1.4,
        0.08 * neon * NEON_GLOW,
        true,
      );
      if (mood === 'sleep') {
        const zt = (time * 0.6) % 1;
        ctx.save();
        ctx.translate(mx + s * 0.8 + zt * 8, my - s * 0.8 - zt * 20);
        ctx.scale(1 + zt * 0.6, 1 + zt * 0.6);
        ctx.globalAlpha = 0.75 * (1 - zt);
        ctx.fillStyle = '#e8f0ff';
        ctx.font = Z_FONT;
        ctx.fillText('z', 0, 0);
        ctx.restore();
      }
      // The young one's splash as it dives in on the win
      if (m.diver && this.dive >= 0 && this.dive < DIVE.SPLASH) {
        const d = this.dive;
        ctx.fillStyle = PAL.SNOW_LIGHT;
        ctx.globalAlpha = 1 - d / DIVE.SPLASH;
        ctx.beginPath();
        for (let k = 0; k < 18; k++) {
          const a = Math.PI + (k / 17) * Math.PI;
          const r = d * 70;
          const x = mx + Math.cos(a) * r;
          const y = waterLine + Math.sin(a) * r * 0.7 + d * d * 50;
          ctx.moveTo(x + 2, y);
          ctx.arc(x, y, 2, 0, TWO_PI);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  private drawMacaque(
    ctx: CanvasRenderingContext2D,
    face: CanvasGradient,
    x: number,
    y: number,
    s: number,
    mood: Mood,
    startle: number,
    snow: number,
    towel: boolean,
    seed: number,
    ballX: number,
    ballY: number,
  ): void {
    const dx = ballX - x;
    const dy = ballY - y;
    const d = Math.hypot(dx, dy) || 1;
    const pose = this.pose;
    pose.mood = mood;
    pose.startle = startle;
    pose.lookX = dx / d;
    pose.lookY = dy / d;
    pose.snow = snow;
    pose.towel = towel;
    pose.seed = seed;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    paintMacaque(ctx, face, pose, s);
    ctx.restore();
  }

  private arm(
    ctx: CanvasRenderingContext2D,
    s: number,
    ax: number,
    ay: number,
    bx: number,
    by: number,
  ): void {
    ctx.lineCap = 'round';
    ctx.strokeStyle = PAL.FUR_DARK;
    ctx.lineWidth = s * 0.42;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = PAL.FUR;
    ctx.lineWidth = s * 0.3;
    ctx.beginPath();
    ctx.moveTo(ax, ay - s * 0.04);
    ctx.lineTo(bx, by - s * 0.04);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#9a7078';
    ctx.beginPath();
    ctx.ellipse(bx, by, s * 0.17, s * 0.11, 0, 0, TWO_PI);
    ctx.fill();
  }

  /** The face's warm gradient in unit size, made once for the context it is drawn on. */
  private faceGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
    if (this.face?.ctx === ctx) return this.face.gradient;
    const gradient = ctx.createRadialGradient(0, 0.05, 0.1, 0, 0.12, 0.8);
    gradient.addColorStop(0, '#e8908c');
    gradient.addColorStop(1, '#b8505a');
    this.face = { ctx, gradient };
    return gradient;
  }

  /**
   * Repaints the still planes when the resolution or the orientation changes, giving the old
   * canvases' memory back at once (iOS caps it).
   */
  private prepareCache(isRotated: boolean, scale: number): void {
    const key = `${isRotated}|${scale}`;
    if (key === this.cacheKey) return;
    this.cacheKey = key;
    for (const plane of this.cache.values()) {
      if (!plane) continue;
      plane.canvas.width = 0;
      plane.canvas.height = 0;
    }
    this.cache.clear();
    const plan = this.plans[isRotated ? 1 : 0];
    for (const id of PLANE_IDS) {
      const [from, bottom] = PLANES[id].rows(plan);
      // From a whole pixel of the layer, so it is copied plainly
      const top = Math.floor(from * scale) / scale;
      const height = Math.ceil((bottom - top) * scale) / scale;
      const canvas = newCanvas(plan.planeWidth * scale, height * scale);
      const g = canvas?.getContext('2d');
      if (!canvas || !g) {
        this.cache.set(`${id}|${isRotated}`, null);
        continue;
      }
      g.scale(scale, scale);
      g.translate(0, -top);
      PLANES[id].paint(g, plan);
      this.cache.set(`${id}|${isRotated}`, { canvas, top, height, scale });
    }
  }

  /** A still plane at its offset: its canvas, or painted straight where it has none. */
  private drawPlane(ctx: CanvasRenderingContext2D, id: PlaneId, plan: Plan, x: number): void {
    const cached = this.cache.get(`${id}|${plan.isPortrait}`);
    if (cached) {
      // On whole pixels of its canvas, so the copy is a plain one, never filtered
      const { scale } = cached;
      const left = Math.round(x * scale) / scale;
      ctx.drawImage(cached.canvas, left, cached.top, plan.planeWidth, cached.height);
      return;
    }
    ctx.save();
    ctx.translate(x, 0);
    PLANES[id].paint(ctx, plan);
    ctx.restore();
  }

  /** A glow centred on (x, y) with radius r: its canvas stamped, or its gradient filled. */
  private stamp(
    ctx: CanvasRenderingContext2D,
    glow: GlowSprite,
    x: number,
    y: number,
    r: number,
    alpha: number,
    isAdditive: boolean,
  ): void {
    if (alpha <= 0.005 || r <= 0) return;
    if (!glow.canvas && !glow.gradient) this.paintGlow(ctx, glow);
    if (isAdditive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, alpha);
    if (glow.canvas) {
      ctx.drawImage(glow.canvas, x - r, y - r, r * 2, r * 2);
    } else if (glow.gradient) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r, r);
      ctx.fillStyle = glow.gradient;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (isAdditive) ctx.globalCompositeOperation = 'source-over';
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
  private neonText(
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
    if (!sign || sign.scale !== scale || sign.size !== size || (!sign.canvas && this.canPaint)) {
      sign = { text, size, color, canvas: this.paintSign(text, size, color, scale), scale };
      this.signs[slot] = sign;
    }
    const a = Math.min(1, alpha);
    if (sign.canvas) {
      const w = sign.canvas.width / scale;
      const h = sign.canvas.height / scale;
      ctx.globalAlpha = a;
      ctx.drawImage(sign.canvas, x - w / 2, y - h / 2, w, h);
      ctx.globalAlpha = 1;
    } else {
      ctx.save();
      ctx.translate(x, y);
      this.strokeNeon(ctx, text, size, color, a);
      ctx.restore();
    }
    this.stamp(ctx, glow, x, y, size * 2.6 * NEON_GLOW, 0.35 * alpha, true);
  }

  private paintSign(
    text: string,
    size: number,
    color: string,
    scale: number,
  ): HTMLCanvasElement | null {
    const font = signFont(size);
    // A fallback font kept forever would be a worse sign than drawing it straight a while
    if (!this.canPaint || document.fonts?.check?.(font) === false) return null;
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
    g.font = signFont(size);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = color;
    g.globalAlpha = 0.22 * alpha;
    g.lineWidth = size * 0.3;
    g.strokeText(text, 0, 0);
    g.globalAlpha = 0.6 * alpha;
    g.lineWidth = size * 0.1;
    g.strokeText(text, 0, 0);
    g.globalAlpha = alpha;
    g.fillStyle = mixHexColors(color, '#ffffff', 0.5);
    g.fillText(text, 0, 0);
    g.globalAlpha = 1;
  }
}

const signFont = (size: number) => `800 ${size}px ${SIGN_FONT}`;
const Z_FONT = `700 10px ${SIGN_FONT}`;
