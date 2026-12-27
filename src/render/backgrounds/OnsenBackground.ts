import { COURT } from '@/match/config';
import { BackdropBall, Background, BackgroundFrame } from '@/render/backgrounds/Background';
import {
  OnsenLeague,
  RAFT,
  paintBag,
  paintBlade,
  paintRental,
  paintHall,
} from '@/render/backgrounds/OnsenLeague';
import { clamp, mixHexColors, randomRange, TWO_PI } from '@/shared/math';

/*
 * The onsen resort of the 80s at night (7б.1, the night valley):
 * stars, ridges in haze, a gondola cable across the sky, ski-run lights down the slope, chalets
 * among snowy cedars; on the left Hotel Saru with a neon macaque in its snowy gable and a
 * cyan vertical one on its corner; the hot spring in front hosts a miniature match.
 *
 * Drawn in planes that drift apart as the view leans toward the ball: the sky, the forest, the
 * bank (hotel, boulders, water), the bathers and the steam, the cedar decks. The still planes are
 * painted once into canvases of their own, at the layer's resolution, and copied each frame.
 */

// The neon night's colors (the concept's light "B")
const PAL = {
  SKY: ['#080b2e', '#32236a', '#af4688', '#ff916d'],
  HORIZON_GLOW: '#7a2a9a',
  FOREST: '#0c0c24',
  FOREST_BACK: '#1a1840',
  FOREST_SNOW: '#8e8ec8',
  ROCK: '#1e1c3a',
  ROCK_SHADE: '#0c0c1c',
  SNOW: '#9a9ad0',
  SNOW_SHADE: '#50508a',
  SNOW_LIGHT: '#d8c8ff',
  RIM_LIGHT: '#ff6ac0',
  WATER: ['#255277', '#13365a', '#111838', '#090e25'],
  FUR: '#7e7486',
  FUR_DARK: '#4e465a',
  BUILDING: '#14122e',
  PINK: '#ff4fa8',
  CYAN: '#3ff0ff',
  AMBER: '#ffd890',
  WINDOW_WARM: '#ffc070',
} as const;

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
const STEAM = {
  COUNT: 18,
  BANK_PUFFS: 23,
  RISE: 0.09,
  SWAY: 14,
  ALPHA: 0.16,
  HOT_ALPHA: 0.14,
} as const; // frames/s, px
const GONDOLAS = { COUNT: 5, SPEED: 0.012 } as const; // cable lengths/s
const RIPPLES = { COUNT: 8, LIFE: 1.6 } as const; // s
// A goal startles the bathers and wakes the sleeper; the win makes the young one dive
const STARTLE = { FADE: 1.2, WAKE: 3 } as const; // 1/s, s
const DIVE = { DOWN: 0.35, UP_FROM: 2.1, UP: 0.6, END: 3.2, SPLASH: 1.2 } as const; // s
const FLASH_FADE = 0.8; // 1/s
// A beat as the warehouse hears it: the pulse jumping high from low
const BEAT = { ON: 0.8, OFF: 0.5 } as const;
const PISTE = { STEPS: 48, DESCENT: 14, LAMPS: 6 } as const; // samples, seconds, floodlights

const SIGN_FONT = "'Tektur Variable', 'Yu Gothic', 'Hiragino Sans', 'Meiryo', sans-serif";
const NOREN_FONT = "'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif JP', 'MS Mincho', serif";
const SIGN_TEXT = 'HOTEL SARU';
const SIGN_LETTERS = ['猿', 'の', '湯'] as const;
const CURTAINS = ['#ffcf86', '#ffb0c8', '#ffd8a0', '#c8f0e8'] as const;
const SIDES = [-1, 1] as const;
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
  player?: boolean;
  snow: number;
  /** Ruffles its fur its own way. */
  seed: number;
}

function makeBathers(width: number, height: number, portrait: boolean): readonly Bather[] {
  const scale = portrait ? RAFT.PORTRAIT_SCALE : 1,
    offset = (RAFT.OFFSET * scale) / width;
  const y = 1 - (portrait ? RAFT.PORTRAIT_INSET : RAFT.INSET) / height;
  return [
    {
      x: portrait ? 0.195 : 0.218,
      y: portrait ? 0.688 : 0.733,
      size: portrait ? 31 : 32,
      mood: 'calm',
      baby: true,
      snow: 0.3,
      seed: 1.1,
    },
    {
      x: 0.5 - offset,
      y,
      size: RAFT.SIZE * scale,
      mood: 'grumpy',
      player: true,
      towel: true,
      snow: 0,
      seed: 2.7,
    },
    {
      x: portrait ? 0.71 : 0.756,
      y: portrait ? 0.749 : 0.725,
      size: portrait ? 33 : 32,
      mood: 'sleep',
      lean: true,
      snow: 0.4,
      seed: 4.2,
    },
    {
      x: 0.5 + offset,
      y,
      size: RAFT.SIZE * scale,
      mood: 'calm',
      player: true,
      diver: true,
      snow: 0,
      seed: 5.9,
    },
  ];
}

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
  floors: { y: number; width: number }[];
  sideLights: string[];
  balconyPots: [number, number][];
  roofIcicles: number[];
  pylons: readonly number[];
  run: { x: number; y: number; radius: number }[];
  lamps: [number, number][];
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
  hall: { x: number; y: number; w: number; h: number };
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

const RIDGE_NEAR_SEED = 4.1;
const nearRidge = (plan: Plan) => ({
  base: plan.horizon + plan.height * 0.03,
  amp: plan.height * 0.09,
});

/** The gondola's cable across the sky, sagging a little in the middle. */
const cableY = (plan: Plan, x: number) => {
  const { height: H, isPortrait: P, planeWidth } = plan;
  const a = H * 0.012;
  const b = H * (P ? 0.17 : 0.199);
  const u = (x + 40) / (planeWidth + 80);
  return a + (b - a) * u + Math.sin(u * Math.PI) * H * 0.021;
};

function makePlan(isPortrait: boolean): Plan {
  const P = isPortrait;
  const width = P ? COURT.HEIGHT : COURT.WIDTH;
  const height = P ? COURT.WIDTH : COURT.HEIGHT;
  const W = width;
  const H = height;
  const planeWidth = W + MARGIN * 2;
  const horizon = H * (P ? 0.27 : 0.32);
  const forestBase = H * (P ? 0.475 : 0.54);
  const bank = H * (P ? 0.535 : 0.59);
  const at = (share: number) => MARGIN + share * W;
  const hotelSize = P ? { w: 210, h: 220 } : { w: 236, h: 176 };
  const hotel = { x: at(P ? -0.008 : -0.01), y: bank - hotelSize.h + 6, ...hotelSize };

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
    floors: [],
    sideLights: [],
    balconyPots: [],
    roofIcicles: [],
    lamps: [],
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
    boom: { x: at(P ? 0.15 : 0.098), y: H - (P ? 44 : 40) },
    vend: { x: at(1) - (P ? 72 : 79), y: 0, w: P ? 38 : 45, h: P ? 84 : 88 },
    bathers: makeBathers(W, H, P),
    hall: { x: hotel.x + 6, y: bank - (P ? 139 : 107), w: P ? 157 : 175, h: P ? 32 : 27 },
    glows: [],
    signCell: P ? 22 : 24,
  };
  plan.vend.y = H - plan.vend.h - 31;

  for (let i = 0; i < 180; i++) {
    plan.stars.push({
      x: Math.random() * planeWidth,
      y: Math.random() * horizon * 0.8,
      alpha: 0.2 + Math.random() * 0.6,
      size: Math.random() > 0.93 ? 1.6 : 0.9,
    });
  }

  // The piste fans out below the upper station. Lamps and skiers share the same centreline.
  const near = nearRidge(plan);
  const summit = at(P ? 0.68 : 0.66);
  const runTop = ridgeY(summit, near.base, near.amp, RIDGE_NEAR_SEED) + 4;
  for (let i = 0; i <= PISTE.STEPS; i++) {
    const u = i / PISTE.STEPS;
    const x = summit + W * (u * (P ? 0.09 : 0.12) + Math.sin(u * 7) * 0.041);
    const y = runTop + u * (forestBase - runTop - 12);
    const radius = 7 + u * 24;
    plan.run.push({ x, y, radius });
    if (i % (PISTE.STEPS / PISTE.LAMPS) === 0 && i < PISTE.STEPS) {
      const side = i < 16 || i >= 32 ? -1 : 1;
      plan.lamps.push([x + side * (radius + 2), y - 7 - 10 * u]);
    }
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
  const floors = P ? 4 : 3;
  const floorH = (bank - 36 - hotel.y - 27) / floors;
  // Keep the original room grid as the lighting plan. Other scenes share the same random
  // stream. The last rows now light the side of the stepped wing and its lobby.
  const rows = P ? 7 : 5;
  const cols = P ? 6 : 8;
  for (let f = 0; f < rows; f++) {
    const fy = hotel.y + 27 + f * floorH;
    const width = hotel.w * (0.72 + (0.28 * f) / (floors - 1));
    if (f < floors) plan.floors.push({ y: fy, width });
    const colW = (width - 10) / cols;
    for (let c = 0; c < cols; c++) {
      const r = Math.random();
      const win: HotelWindow = {
        x: hotel.x + 6 + c * colW,
        y: fy + 3,
        w: colW - (f === 0 ? 2 : 6),
        h: floorH - 9,
        kind: r > 0.45 ? 'lit' : r > 0.38 ? 'tv' : 'dark',
        curtain: CURTAINS[0],
        who: 'none',
      };
      if (win.kind === 'lit') {
        win.curtain = CURTAINS[Math.floor(Math.random() * CURTAINS.length)];
        const who = Math.random();
        win.who = who > 0.86 ? 'guest' : who > 0.8 ? 'monkey' : 'none';
        if (f < floors && plan.windows.filter((w) => w.kind === 'lit').length % 5 === 0) {
          plan.glows.push([win.x + win.w / 2, win.y + win.h / 2]);
        }
      }
      if (f >= floors)
        plan.sideLights.push(
          win.kind === 'lit' ? win.curtain : win.kind === 'tv' ? '#65bfd8' : '#50466b',
        );
      else {
        if (f === 0) win.kind = 'lit';
        plan.windows.push(win);
      }
    }
    if (f < rows - 1 && Math.random() > 0.4) {
      const floor = plan.floors[f % floors];
      plan.balconyPots.push([
        hotel.x + 10 + Math.random() * (floor.width - 20),
        floor.y + floorH - 9,
      ]);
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

  // Move the entire snow cap with the sleeping guest, including its world-space icicles.
  const rock = plan.waterStones[0],
    sleeper = plan.bathers[2];
  const shift = at(sleeper.x) + sleeper.size * 1.85 - rock.x;
  rock.x += shift;
  rock.y = H * sleeper.y + sleeper.size * 0.79;
  for (let i = 0; i < rock.icicles.length; i += 2) rock.icicles[i] += shift;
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

type Brush = CanvasRenderingContext2D;

// A repeatable grain for the cached scenery, independent of the order the planes are repainted.
function grain(index: number) {
  const n = Math.sin(index * 78.233 + 2.71) * 43758.5453;
  return n - Math.floor(n);
}

function facet(g: Brush, color: string, ...points: number[]) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
  g.fill();
}

// Elliptical pools of light, baked into the plane once.
function halo(
  g: Brush,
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

// The west faces pick up the last rose light. Broken spurs on the shadow side
// make the snow line readable even at the scale of the portrait background.
function paintAlps(g: Brush, plan: Plan) {
  const { height: H, planeWidth: w, forestBase: base } = plan;
  const peaks = [
    [0, 0.29],
    [0.1, 0.23],
    [0.25, 0.354],
    [0.38, 0.26],
    [0.46, 0.32],
    [0.55, 0.215],
    [0.58, 0.23],
    [0.66, 0.15],
    [0.74, 0.254],
    [0.79, 0.215],
    [0.86, 0.31],
    [0.94, 0.18],
    [1, 0.253],
  ];
  const scale = plan.isPortrait ? 0.92 : 1;
  for (let i = 0; i < peaks.length - 1; i++) {
    const [u, a] = peaks[i],
      [v, b] = peaks[i + 1];
    const left = u * w,
      right = v * w,
      top = a * H * scale,
      bottom = b * H * scale;
    const sun = a > b;
    const foot = left + (sun ? -1 : 1) * H * 0.092;
    // Clip the snow and shadows to one continuous skyline.
    g.save();
    g.beginPath();
    g.moveTo(left, base);
    for (let k = 0; k <= 32; k++) {
      const t = k / 32;
      const slope = t * t * (3 - 2 * t);
      g.lineTo(left + (right - left) * t, top + (bottom - top) * (0.32 * t + 0.68 * slope));
    }
    g.lineTo(right, base);
    g.clip();
    g.fillStyle = sun ? '#7165a3' : '#322f6b';
    g.fill();
    for (let k = 0; k < 7; k++) {
      const n = i * 7 + k;
      const t = (k + 0.5) / 7;
      const x = left + (right - left) * t;
      const y = top + (bottom - top) * t;
      const d = (0.028 + grain(n + 12) * 0.078) * H;
      const span = (right - left) / 7;
      facet(
        g,
        sun ? '#a490cb' : '#655fa6',
        x - span,
        y - 0.04 * H,
        x + span,
        y - 0.04 * H,
        x + (sun ? -1 : 1) * d * 0.39,
        y + d,
      );
    }
    if (sun)
      facet(g, '#ffa0b485', left, top, right, bottom - H * 0.03, right, bottom + 3, left, top + 4);
    facet(g, '#25245976', left, top + 3, right, bottom + H * 0.08, foot, base);
    g.restore();
  }
  g.fillStyle = vgrad(g, H * 0.16, base, ['#462e8100', '#382c73a8', '#282457']);
  g.fillRect(0, H * 0.16, w, base - H * 0.16);
}

function paintSky(g: Brush, plan: Plan): void {
  const { planeWidth: LW, height: H, horizon, forestBase } = plan;
  g.fillStyle = vgrad(g, 0, horizon, PAL.SKY);
  g.fillRect(0, 0, LW, forestBase);
  halo(g, LW * 0.56, horizon * 0.91, LW * 0.52, H * 0.27, PAL.HORIZON_GLOW, 0.62);
  for (const star of plan.stars) {
    g.fillStyle = rgba('#cfefff', star.alpha);
    g.fillRect(star.x, star.y, star.size, star.size);
    if (star.size > 1) halo(g, star.x, star.y, 6, 6, '#82cfff', 0.34);
  }
  for (let i = 0; i < 26; i++) {
    const x = grain(i) * LW,
      y = (0.14 + grain(i + 20) * 0.17) * H;
    halo(g, x, y, 40 + grain(i + 3) * 135, 1 + grain(i + 17) * 4, '#ffb1b8', 0.22);
  }
  paintAlps(g, plan);
  const near = nearRidge(plan);
  g.fillStyle = vgrad(g, H * 0.26, forestBase, ['#1d224b', '#3f397b', '#735281']);
  g.beginPath();
  g.moveTo(0, forestBase);
  for (let x = 0; x <= LW; x += 2) g.lineTo(x, ridgeY(x, near.base, near.amp, RIDGE_NEAR_SEED));
  g.lineTo(LW, forestBase);
  g.fill();
  g.fillStyle = vgrad(g, forestBase - H * 0.18, forestBase, ['#39356900', '#3f397c', '#24274f']);
  g.fillRect(0, forestBase - H * 0.18, LW, H * 0.18);
  // Windows along the switchbacks of a small village in the valley.
  for (let i = 0; i < 115; i++) {
    const x = LW * (0.32 + 0.55 * grain(i));
    const y = forestBase - H * (0.07 + 0.07 * grain(i + 17)) + 11 * Math.sin(x * 0.035);
    const h = 3 + grain(i + 7) * 8;
    halo(g, x, y + 4, h * 2.6, h * 0.82, '#33315d', 0.9);
    g.fillStyle = '#383460';
    g.fillRect(x, y - h, h * 1.1, h + 4);
    g.fillStyle = '#756998';
    g.fillRect(x - 1, y - h, h * 1.1 + 2, 1.3);
    g.fillStyle = i % 3 ? '#eda66f' : '#e5779a';
    g.fillRect(x + 1, y - h * 0.7, 2, 1.3);
    g.fillRect(x + h * 0.7, y - 2, 1.4, 1.4);
    if (i % 3 === 0) halo(g, x, y, 13, 7, '#ff973e', 0.38);
  }
  g.fillStyle = vgrad(g, forestBase - H * 0.145, forestBase, [
    '#43397600',
    '#5c508292',
    '#51477d',
    '#312758',
  ]);
  g.fillRect(0, forestBase - H * 0.145, LW, H * 0.145);
  // Snow banks, paired ski tracks and pools of light break up the groomed snow.
  const band = (l: number, r: number, color: string, tracks = false) => {
    g.beginPath();
    for (const side of SIDES) {
      for (let j = 0; j < plan.run.length; j++) {
        const i = side === 1 ? j : plan.run.length - 1 - j;
        const { x, y, radius } = plan.run[i];
        const turn = tracks ? 0.36 * Math.sin(i * 0.39) : 0;
        g.lineTo(x + ((side === 1 ? l : r) + turn) * radius, y);
      }
    }
    g.fillStyle = color;
    g.fill();
  };
  band(-1.14, 1.12, '#444474');
  band(-1, 1, '#7375a4');
  band(-1, -0.83, '#9998b8');
  band(0.73, 1, '#626498');
  band(0, 0.04, '#9598c2', true);
  band(0.12, 0.16, '#9296b9', true);
  const top = plan.run[0];
  g.fillStyle = '#252038';
  g.fillRect(top.x - 8, top.y - 7, 16, 8);
  facet(g, '#988cab', top.x - 11, top.y - 7, top.x, top.y - 13, top.x + 11, top.y - 7);
  g.fillStyle = '#d59663';
  g.fillRect(top.x - 5, top.y - 5, 4, 3);
  g.fillRect(top.x + 2, top.y - 5, 4, 3);
  for (let i = 3; i < plan.run.length; i += 3) {
    const b = plan.run[i];
    const x = b.x + (i % 2 ? -1 : 1) * (b.radius + 6 + grain(i) * 9);
    const h = 5 + grain(i + 1) * 11;
    facet(g, '#26264b', x - h * 0.23, b.y, x, b.y - h, x + h * 0.23, b.y);
    facet(g, '#595881', x - h * 0.23, b.y, x, b.y - h, x, b.y - 4);
  }
  for (const [i, [x, y]] of plan.lamps.entries()) {
    const base = plan.run[(i * PISTE.STEPS) / PISTE.LAMPS];
    const dx = Math.sign(base.x - x);
    g.fillStyle = '#242342';
    g.fillRect(x - 0.8, y, 1.6, base.y - y + 1);
    g.fillRect(x - 3, y - 2, 6, 3);
    facet(g, '#ffdea633', x - 2, y, x + 2, y, base.x + 7, base.y + 3, base.x - 7, base.y + 3);
    halo(g, x + dx * base.radius * 0.8, base.y, base.radius, 5, '#ffdda0', 0.48);
  }

  // The pylons, lattice steel, and the cable's two wires
  g.strokeStyle = '#120f26';
  g.fillStyle = '#120f26';
  g.lineWidth = 2;
  for (const px of plan.pylons) {
    const top = cableY(plan, px) - 4;
    const foot = ridgeY(px, near.base, near.amp, RIDGE_NEAR_SEED) + 5;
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
    g.fillStyle = '#25214a';
    g.fillRect(px - 9, foot - 6, 18, 6);
    halo(g, px, foot, 41, 9, '#292450', 0.85);
    halo(g, px, foot, 29, 12, '#42376d', 0.94);
  }
  g.strokeStyle = '#0e0c20';
  g.lineWidth = 1.4;
  for (const dy of [0, 3]) {
    g.beginPath();
    for (let x = -40; x <= LW + 40; x += 10) g.lineTo(x, cableY(plan, x) + dy);
    g.stroke();
  }
}

// The last snow sits on the windward edges of the sprays. Trees open out
// towards the pass, leaving the village and the bottom of the run in view.
function paintCedar(g: Brush, x: number, base: number, h: number, near: boolean) {
  const width = h * (0.17 + grain(x) * 0.09);
  const ink = near ? PAL.FOREST : PAL.FOREST_BACK;
  const shade = near ? '#333667' : '#494478';
  const snow = near ? '#7378a8' : '#635d94';
  g.fillStyle = ink;
  g.fillRect(x - 0.6, base - h, 1.2, h);
  for (let k = 0; k < 12; k++) {
    const f = (k + 1) / 12;
    const y = base - h + f * h * 0.86;
    for (const side of SIDES) {
      const seed = x + side * k;
      const dx = side * width * (0.12 + 0.88 * f) * (0.74 + 0.4 * grain(seed));
      const dy = h * (0.034 + grain(seed * 7) * 0.055);
      const tip = x + dx;
      facet(
        g,
        ink,
        x - side,
        y - h * 0.1,
        tip,
        y + dy,
        x + dx * 0.6,
        y + dy * 0.82,
        tip + side,
        y + dy + h * 0.026,
        x - side,
        y + h * 0.09,
      );
      facet(
        g,
        shade,
        x,
        y - h * 0.075,
        tip,
        y + dy,
        x + dx * 0.48,
        y + dy * 0.55,
        x,
        y + 0.012 * h,
      );
      if (grain(seed + 33) > 0.24)
        facet(
          g,
          snow,
          x,
          y - h * 0.075,
          tip,
          y + dy,
          x + dx * 0.36,
          y - h * 0.008,
          x,
          y - h * 0.046,
        );
    }
  }
}

function paintForest(g: Brush, plan: Plan): void {
  const { planeWidth: LW, height: H, forestBase, bank } = plan;
  // A continuous spur carries the chalets. Its far lip disappears into mist.
  facet(
    g,
    '#343467',
    0,
    forestBase - 5,
    LW * 0.47,
    forestBase - 2,
    LW * 0.63,
    forestBase - 15,
    LW * 0.77,
    forestBase - 9,
    LW * 0.96,
    forestBase - H * 0.12,
    LW,
    forestBase - H * 0.15,
    LW,
    bank,
    0,
    bank,
  );
  g.fillStyle = vgrad(g, forestBase - 20, bank, ['#332d6800', '#514d85', '#211e47']);
  g.fillRect(0, forestBase - 20, LW, bank - forestBase + 20);
  for (const cedar of plan.backCedars) {
    const u = (cedar.x - MARGIN) / plan.width;
    const rise = Math.min(1, Math.abs(u - 0.545) * 2.4);
    paintCedar(g, cedar.x, forestBase + 9, cedar.height * (0.3 + 0.66 * rise * rise), false);
  }
  for (let i = 0; i < 42; i++) {
    const x = grain(i + 50) * LW;
    const h = (0.034 + grain(i) * 0.054) * H;
    paintCedar(g, x, forestBase + 6, h, false);
  }
  halo(g, LW * 0.54, forestBase - 10, LW * 0.36, 35, '#9b79ca', 0.33);

  // A darker stand of cedars frames the holiday lights beyond.
  for (const u of [0.428, 0.455, 0.472, 0.65, 0.745, 0.84, 0.948]) {
    const x = X(plan, u);
    paintCedar(g, x, bank - 8, H * (0.085 + grain(x) * 0.105), true);
  }
  for (const { x, base, w, h } of plan.chalets) {
    facet(
      g,
      '#393668',
      x - w * 1.7,
      base + 25,
      x - w * 0.6,
      base - 3,
      x + w * 0.53,
      base - 2,
      x + w,
      base + 23,
    );
    facet(
      g,
      '#7978a2',
      x - w * 1.7,
      base + 20,
      x - w * 0.6,
      base - 3,
      x + w * 0.53,
      base - 2,
      x + w * 0.8,
      base + 6,
      x - w * 0.58,
      base + 5,
    );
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
    const u = (cedar.x - MARGIN) / plan.width;
    if (u > 0.39 && u < 0.93) continue;
    paintCedar(g, cedar.x, bank, cedar.height * (u < 0.4 ? 0.57 : 1.04), true);
  }
  for (const u of [0.32, 0.36, 0.91, 0.965, 1.02]) {
    paintCedar(g, X(plan, u), bank, H * (u < 0.4 ? 0.18 : u === 0.91 ? 0.17 : 0.31), true);
  }
  for (const cabin of plan.chalets) {
    halo(g, cabin.x, cabin.base + 2, 29, 8, '#ffc471', 0.46);
    halo(g, cabin.x, cabin.base - 7, 18, 18, '#ff9944', 0.51);
  }
  for (let k = 0; k < 22; k++) {
    const x = LW * (0.4 + grain(k) * 0.6);
    paintCedar(g, x, bank - 3, 13 + grain(k + 90) * 26, true);
  }
  halo(g, LW * 0.54, bank, LW * 0.52, 34, '#4c7caf', 0.65);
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
  facet(
    g,
    '#383555',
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
    '#252341',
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
  halo(g, x - rw * 0.5, y - rh * 0.28, rw * 0.56, rh * 0.65, x < 280 ? '#fd6c9e' : '#55baca', 0.21);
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

// The gable frames Saru's face above the dining room. Each lower balcony reaches
// further into the valley, leaving room for the bath sign on the last corner.
function paintHotel(g: Brush, plan: Plan) {
  const { hotel, bank, door } = plan;
  const { x: hx, y: hy, w: hw } = hotel;
  const corner = hx + hw;
  let sideLight = 0;
  for (const { y, width } of plan.floors) {
    const edge = hx + width;
    g.fillStyle = vgrad(g, y, y + 36, ['#291930', '#643544']);
    g.fillRect(hx, y, width, bank - y);
    facet(g, '#2a2344', edge, y, edge + 34, y + 10, edge + 34, bank, edge, bank);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = mixHexColors('#302345', plan.sideLights[sideLight++], 0.47);
      g.fillRect(edge + 3 + i * 8, y + 7 + i * 2, 5, 16);
    }
    facet(g, '#827fa4', edge - 2, y - 5, edge + 35, y + 6, edge + 35, y + 11, edge - 2, y);
  }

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

  for (let i = 0; i < plan.floors.length; i++) {
    const { y, width } = plan.floors[i];
    const bottom = plan.floors[i + 1]?.y ?? bank - 36;
    // Pendant lamps and silhouettes at the long bar distinguish the restaurant from the rooms.
    if (i === 0) {
      for (let x = hx + 18; x < hx + width; x += 34) {
        g.fillStyle = '#48243c';
        g.fillRect(x, y, 1, 6);
        facet(g, '#682f44', x - 5, y + 9, x, y + 4, x + 5, y + 9);
        g.fillStyle = '#ffda8a';
        g.fillRect(x - 4, y + 9, 8, 1.5);
        halo(g, x, y + 11, 17, 15, '#ff943d', 0.6);
      }
      g.fillStyle = '#623442';
      g.fillRect(hx, bottom - 16, width, 3);
    }
    g.fillStyle = '#2d1b32';
    for (let x = hx; x < hx + width; x += 6) g.fillRect(x, bottom - 12, 1, 10);
    g.fillRect(hx, bottom - 13, width, 2);
    g.fillRect(hx, bottom - 5, width + 8, 8);
    g.fillStyle = '#e98477';
    g.fillRect(hx, bottom - 4, width, 1);
    const reach = width + 12;
    facet(
      g,
      '#6c668d',
      hx,
      bottom - 7,
      hx + reach - 42,
      bottom - 10,
      hx + reach,
      bottom - 5,
      hx + reach,
      bottom - 2,
      hx,
      bottom - 3,
    );
    facet(
      g,
      '#b2adce',
      hx,
      bottom - 7,
      hx + reach - 42,
      bottom - 11,
      hx + reach,
      bottom - 6,
      hx + reach - 41,
      bottom - 8,
      hx,
      bottom - 5,
    );
    for (let x = 8; x < reach; x += 11)
      facet(
        g,
        '#b1aac9',
        hx + x,
        bottom - 4,
        hx + x + 2,
        bottom - 4,
        hx + x + 1,
        bottom + grain(x) * 6,
      );
  }
  for (const [x, y] of plan.balconyPots) {
    g.fillStyle = '#622e40';
    g.fillRect(x - 4, y - 4, 8, 4);
    facet(g, '#1d2c40', x - 5, y - 4, x, y - 14, x + 5, y - 4);
    facet(g, '#9393ba', x - 4, y - 7, x, y - 14, x + 1, y - 9);
  }
  paintIcicles(g, plan.roofIcicles, bank - 38);
  const cx = hx + hw * 0.39;
  const peak = hy - 55,
    eave = hy + 26,
    span = hw * 0.47;
  facet(g, '#452137', cx - span, eave, cx, peak, cx + span, eave);
  for (let i = -16; i <= 16; i++) {
    const x = cx + (i * span) / 17;
    const h = (eave - peak) * (1 - Math.abs(i) / 17);
    g.fillStyle = i % 4 ? '#301932' : '#753a48';
    g.fillRect(x, eave - h, 2, h);
  }
  for (const side of SIDES) {
    const edge = cx + span * side;
    facet(g, '#23152e', cx, peak - 2, edge, eave - 2, edge, eave + 7, cx, peak + 7);
    facet(g, '#76698e', cx, peak - 5, edge, eave - 6, edge, eave, cx, peak);
    facet(g, '#bbb2d3', cx, peak - 6, edge, eave - 6, edge, eave - 3, cx, peak - 2);
    for (let i = 0; i < 17; i++) {
      const u = i / 17;
      const x = cx + span * side * u;
      const y = peak + (eave - peak) * u - 5;
      facet(g, '#c7c0da', x, y - 2 - grain(i) * 2, x + side * 9, y + 6, x, y + 1);
    }
    facet(g, '#d5787c', cx, peak + 7, edge, eave + 7, edge, eave + 8, cx, peak + 8);
  }
  g.fillStyle = '#21162d';
  g.fillRect(cx - span + 10, eave - 24, span * 2 - 20, 25);
  g.fillStyle = '#9a5564';
  g.fillRect(cx - span + 10, eave, span * 2 - 20, 1);
  for (const side of SIDES) {
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#77334f' : '#51203c';
      g.fillRect(cx + side * (hw * 0.29 + i * 5) - 1, eave - 23, 3, 22);
    }
  }
  halo(g, cx, eave - 18, span, 45, PAL.PINK, 0.42);
  g.save();
  g.translate(cx, hy - 13);
  const disc = (x: number, y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TWO_PI);
    g.fill();
  };
  for (const side of SIDES) disc(side * 16, 0, 5, PAL.PINK);
  disc(0, 0, 17, '#ff76aa');
  disc(0, 0, 15, '#301936');
  for (const side of SIDES) disc(side * 6, -1, 7, '#ff94a9');
  disc(0, 4, 8, '#ff94a9');
  disc(0, 2, 1.5, '#301936');
  g.strokeStyle = '#301936';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 4, 4, 0.35, Math.PI - 0.35);
  g.stroke();
  g.strokeStyle = '#ff98c1';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(14, 9);
  g.lineTo(24, 12);
  g.lineTo(30, 7);
  g.stroke();
  paintBlade(g, 28, 2, 0.86, 0.44, '#6aa4ff');
  disc(24, 11, 4, '#ffc4c0');
  g.rotate(-0.15);
  g.fillStyle = PAL.CYAN;
  g.fillRect(-9, -18, 18, 5);
  g.fillStyle = '#b9e8ef';
  g.fillRect(-7, -20, 14, 3);
  g.restore();
  g.fillStyle = '#33193c';
  g.fillRect(hx, bank - 34, hw, 36);
  for (let x = hx + 2; x < corner; x += 11) {
    const glow =
      plan.sideLights[
        sideLight + Math.floor(((x - hx) / hw) * (plan.sideLights.length - sideLight))
      ];
    g.fillStyle = vgrad(g, bank - 31, bank, [
      mixHexColors('#ffc878', glow, 0.28),
      '#e26b44',
      '#672e49',
    ]);
    g.fillRect(x, bank - 31, 9, 28);
    g.fillStyle = '#6d3041';
    g.fillRect(x, bank - 25, 10, 1);
  }
  halo(g, hx + hw * 0.5, bank - 12, hw * 0.76, 40, '#ff7b32', 0.47);
  for (const near of [-1, 1]) {
    const x = door.x + door.w * 0.5 + near * (door.w * 0.5 + 9);
    lantern(g, x, bank - 19, 4);
  }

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

  halo(g, corner + 10, hy + 85, 45, 91, '#06c7ed', 0.42);
  const vx = hotel.x + hotel.w + 2;
  const vy = hotel.y + 62;
  const cell = plan.signCell;
  g.fillStyle = '#120e24';
  g.fillRect(vx - 2, vy - 4, cell + 4, cell * SIGN_LETTERS.length + 8);
  g.fillStyle = '#2a2448';
  g.fillRect(vx - 6, vy + 4, 4, 3);
  g.fillRect(vx - 6, vy + cell * SIGN_LETTERS.length - 6, 4, 3);
  g.fillStyle = '#519baf';
  g.fillRect(vx - 2, vy - 4, 1, cell * SIGN_LETTERS.length + 8);
}

function lantern(g: Brush, x: number, y: number, r: number) {
  halo(g, x, y, 6 * r, 6 * r, '#ff6437', 0.65);
  g.fillStyle = '#140d27';
  g.fillRect(x - r * 0.9, y - r * 1.72, r * 1.8, r * 0.52);
  g.fillRect(x - r * 0.8, y + r * 1.2, r * 1.6, r * 0.4);
  g.fillStyle = '#401b2c';
  g.fillRect(x - r * 0.55, y - r * 1.6, r * 1.1, r * 3.2);
  g.fillStyle = vgrad(g, y - r * 1.45, y + r * 1.45, [
    '#b03246',
    '#ffae52',
    '#ffb14f',
    '#f57939',
    '#972541',
  ]);
  g.beginPath();
  g.ellipse(x, y, r, r * 1.38, 0, 0, TWO_PI);
  g.fill();
  g.fillStyle = '#8c342770';
  for (let i = -2; i <= 2; i++) g.fillRect(x - r * 0.9, y + r * i * 0.42, r * 1.8, 0.7);
}

function paintBank(g: Brush, plan: Plan) {
  const { height: H, bank, planeWidth: LW, spout, hotel } = plan;
  paintHotel(g, plan);
  paintHall(g, plan.hall.x, plan.hall.y, plan.hall.w, plan.hall.h);
  g.fillStyle = vgrad(g, bank - 10, H, PAL.WATER);
  g.fillRect(0, bank - 4, LW, H - bank + 4);
  const sx = hotel.x + hotel.w * 0.5;
  halo(g, sx, bank + 24, hotel.w * 0.75, 135, '#fe4677', 0.44);
  halo(g, sx + hotel.w * 0.53, bank + 60, 55, 147, '#14baba', 0.4);
  halo(g, LW * 0.82, bank + 46, 130, 130, '#04ccd5', 0.34);
  // Mostly horizontal brush marks, narrower in the distance. Leave some dark
  // gaps between the lights so the moving reflections have room to breathe.
  for (let i = 0; i < 660; i++) {
    const x = grain(i + 4) * LW;
    const d = grain(i + 681);
    const y = bank + d * (H - bank);
    const glow = Math.exp(-(((x - sx) / 100) ** 2));
    g.fillStyle = rgba(
      i % 3 === 0 ? '#091232' : glow > 0.45 ? (i % 2 ? '#ff8b67' : '#fc4eab') : '#66e6eb',
      (0.05 + grain(i + 3) * 0.21) * (1 - d * 0.75),
    );
    g.fillRect(x, y, 2 + grain(i + 233) * (10 + 32 * d), 0.5 + grain(i + 707) * 1.1);
  }
  // An inlet cut into the far shore. The two banks enclose the bathers.
  const shore = (u: number) =>
    bank - 4 + Math.pow(Math.abs(u - 0.5) * 2, 3) * H * 0.102 + Math.sin(u * 19) * 3;
  g.fillStyle = '#141531';
  g.beginPath();
  g.moveTo(0, bank - 6);
  for (let x = 0; x <= LW; x += 2) g.lineTo(x, shore((x - MARGIN) / plan.width));
  g.lineTo(LW, bank - 6);
  g.fill();
  for (let k = 0; k < 36; k++) {
    const u = k / 35;
    const x = X(plan, u);
    const y = shore(u);
    const width = plan.width / 35;
    const high = 4 + grain(k) * 10;
    facet(
      g,
      '#262143',
      x - width,
      y + 1,
      x - width * 0.55,
      y - high,
      x + width * 0.67,
      y - high * 0.67,
      x + width,
      y + 1,
    );
    facet(
      g,
      '#9589be',
      x - width,
      y - 3,
      x - width * 0.55,
      y - high - 3,
      x + width * 0.55,
      y - high * 0.8,
      x + width,
      y - 2,
      x,
      y - high * 0.56,
    );
    halo(g, x, y + 1, width, 3, '#50e5ff', 0.27);
  }
  for (let i = 0; i < plan.boulders.length; i++) {
    const rock = plan.boulders[i];
    const u = (rock.x - MARGIN) / plan.width;
    const curve = Math.pow(Math.abs(u - 0.5) * 2, 3);
    const y = shore(u);
    paintBoulder(g, { ...rock, y, rh: rock.rh * (0.64 + 0.57 * curve) });
  }
  // The ledges advance towards the viewer on both sides of the inlet.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const u = 0.5 + side * (0.49 - i * 0.023);
      const x = X(plan, u);
      const y = shore(u) + i * 2;
      const h = 14 + grain(i + side) * 19;
      paintBoulder(g, { x, y, rw: 18 + grain(x) * 20, rh: h, icicles: [], drift: false });
      halo(g, x, y + h * 0.32, 26, 4, '#67ddea', 0.37);
    }
  }
  for (const u of [0.097, 0.35, 0.72, 0.906]) {
    const x = X(plan, u);
    const y = shore(u) - 9;
    const r = u < 0.1 || u > 0.9 ? 6 : 4;
    g.fillStyle = '#24152d';
    g.fillRect(x - 2, y - r * 4, 4, r * 5 + 6);
    lantern(g, x, y - r * 3, r);
    halo(g, x, y + 1, r * 5, r * 1.65, '#fe9146', 0.55);
    halo(g, x, y + r * 5, r * 2, r * 6, '#ff9450', 0.46);
  }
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

// Wet cedar planks in the near corners, only a sliver of deck in the playing lane.
function paintFront(g: Brush, plan: Plan) {
  const { height: H, planeWidth: w, boom, vend } = plan;
  for (const side of SIDES) {
    g.save();
    g.translate(side === 1 ? 0 : w, H);
    g.scale(side, 1);
    const reach = side === 1 ? boom.x + 69 : w - vend.x + 27;
    for (let i = 0; i < 5; i++) {
      const end = reach + i * 19;
      const y = -37 + i * 9;
      facet(g, '#0c0d23', 0, y, end, y, end + 20, y + 10, 0, y + 10);
      facet(g, i % 2 ? '#35213e' : '#271d37', 0, y, end, y, end + 14, y + 7, 0, y + 7);
      g.fillStyle = side === 1 ? '#bd668b' : '#547593';
      g.fillRect(0, y, end, 0.9);
      for (let j = 0; j < 20; j++) {
        g.fillStyle = j % 3 ? '#1f102388' : '#ba85ae44';
        g.fillRect(grain(j + i * 5) * (end - 30), y + 1 + grain(i + j * 4) * 6, grain(j) * 32, 0.7);
      }
    }
    halo(g, reach - 47, -31, 75, 28, side === 1 ? '#ff5588' : '#1fdaff', 0.27);
    g.restore();
  }
  // A pair of snow-covered ledges between the wood and the water.
  for (const x of [boom.x + 84, vend.x - 29]) {
    const sign = x < w / 2 ? 1 : -1;
    paintBoulder(g, { x, y: H - 19, rw: 32, rh: 23, icicles: [], drift: false });
    paintBoulder(g, { x: x + sign * 32, y: H - 4, rw: 33, rh: 16, icicles: [], drift: false });
    halo(g, x, H - 32, 32, 14, sign > 0 ? '#ef679e' : '#87dfff', 0.36);
  }
  // Wooden wash bucket, with a folded hand towel over the rim.
  const bx = boom.x + 53;
  const by = H - 41;
  facet(g, '#b57650', bx - 13, by - 1, bx + 13, by - 1, bx + 10, by + 14, bx - 11, by + 14);
  for (let i = -10; i < 12; i += 4) {
    g.fillStyle = '#774538';
    g.fillRect(bx + i, by, 1, 13);
  }
  g.fillStyle = '#42233b';
  g.beginPath();
  g.ellipse(bx, by, 13, 3, 0, 0, TWO_PI);
  g.fill();
  g.fillRect(bx - 12, by + 10, 24, 1.5);
  g.fillStyle = '#a5a4ce';
  g.fillRect(bx - 6, by - 3, 10, 12);
  g.fillStyle = '#66578c';
  g.fillRect(bx - 6, by + 5, 10, 1.5);
  // A cassette boombox: handle, deck with a tape in it, two speakers (their cones thump live)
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
  for (const side of SIDES) {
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

  g.fillStyle = '#ff5685';
  g.fillRect(boom.x - 27, boom.y - 21, 54, 1);
  // A returnable glass bottle of milk beside the wash bucket.
  const milk = boom.x - 43;
  g.fillStyle = '#b9cac8';
  g.beginPath();
  g.roundRect(milk - 4, H - 47, 8, 15, 2);
  g.fill();
  g.fillRect(milk - 2, H - 51, 4, 5);
  g.fillStyle = '#e65359';
  g.fillRect(milk - 3, H - 52, 6, 2);
  g.fillRect(milk - 4, H - 43, 8, 6);
  paintBag(g, MARGIN + (plan.isPortrait ? 123 : 145), H - 28, plan.isPortrait ? 0.76 : 0.93);
  // The rental kiosk sits on the same deck as the sports bag.
  facet(
    g,
    '#243154',
    vend.x,
    vend.y,
    vend.x - 11,
    vend.y + 7,
    vend.x - 11,
    vend.y + vend.h - 2,
    vend.x,
    vend.y + vend.h,
  );
  g.fillStyle = '#668ab1';
  g.fillRect(vend.x, vend.y, vend.w, vend.h);
  g.fillStyle = '#9decff';
  g.fillRect(vend.x, vend.y, vend.w, 3);
  paintRental(g, vend.x, vend.y, vend.w, plan.isPortrait);
  g.fillStyle = mixHexColors(PAL.SNOW, '#000000', 0.1);
  g.beginPath();
  g.ellipse(vend.x + vend.w / 2, vend.y, vend.w * 0.55, 5, 0, Math.PI, TWO_PI);
  g.fill();
}

const PLANES = {
  sky: { paint: paintSky, rows: (p: Plan) => [0, p.forestBase] },
  forest: { paint: paintForest, rows: (p: Plan) => [p.height * 0.095, p.bank] },
  bank: { paint: paintBank, rows: (p: Plan) => [p.hotel.y - 62, p.height] },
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
  // Backlit ears stay behind the tufts when the face turns.
  for (const side of SIDES) {
    g.fillStyle = side < 0 ? '#d1849a' : '#91748b';
    g.beginPath();
    g.ellipse(side * 0.99, 0.03, 0.19, 0.23, 0, 0, TWO_PI);
    g.fill();
    g.fillStyle = '#804656';
    g.beginPath();
    g.ellipse(side * 1.022, 0.03, 0.1, 0.132, 0, 0, TWO_PI);
    g.fill();
  }
  g.fillStyle = PAL.FUR;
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
  for (const side of SIDES) {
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

  g.save();
  g.translate(pose.lookX * 0.14, pose.lookY * 0.05);
  g.scale(pose.mood === 'grumpy' ? 0.94 : 1, pose.mood === 'sleep' ? 0.9 : 1);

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
  for (const side of SIDES) {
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

  for (const side of SIDES) {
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

  g.fillStyle = '#ffae9670';
  g.beginPath();
  g.ellipse(0, 0.334, 0.298, 0.234, 0, 0, TWO_PI);
  g.fill();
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
  g.restore();
  g.strokeStyle = '#7ed6ed';
  g.globalAlpha = 0.54;
  g.lineWidth = 0.06;
  g.beginPath();
  g.arc(0, 0, 1.01, -0.75, 0.28);
  g.stroke();
  g.globalAlpha = 1;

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

  private readonly league = new OnsenLeague();
  private readonly cache = new Map<PlaneId, CachedPlane | null>();
  private cachedScale = -1;
  private cachedPortrait = false;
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
    this.league.drop();
    this.startle = 1;
    this.wake = STARTLE.WAKE;
    this.dive = 0;
    this.flash = 1;
  }

  /** A goal: the bathers flinch, the sleeper wakes, the baby ducks behind its mother. */
  public onGoal(): void {
    this.league.drop();
    this.startle = 1;
    this.wake = STARTLE.WAKE;
  }

  public resume(seconds: number): void {
    // The bathers can finish a dive off screen. Do not replay missed beats or particle steps.
    const submerged = this.dive < 0 ? 0 : Math.min(seconds, DIVE.END - this.dive);
    this.league.advance(submerged, true);
    this.league.advance(seconds - submerged, false);
    this.advanceClock(seconds, null);
    this.lastPulse = 0;
  }

  public advance(dt: number, pulse: number, heat: number, ball: BackdropBall = null): void {
    this.league.advance(dt, this.dive >= 0);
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
    this.advanceClock(dt, ball, heat);
  }

  private advanceClock(dt: number, ball: BackdropBall, heat = 0): void {
    this.clock += dt;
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
    this.addRipple(this.beat % this.plans[0].bathers.length);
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
    // The ball, eased, in this orientation's frame (the stage turns a quarter for a phone upright)
    const ballX = isRotated ? this.look.y : this.look.x;
    const ballY = isRotated ? COURT.WIDTH - this.look.x : this.look.y;

    const sky = -MARGIN + cam * DEPTH.SKY;
    this.drawPlane(ctx, 'sky', plan, sky);
    for (const [x, y] of plan.lamps) {
      ctx.fillStyle = PAL.AMBER;
      ctx.globalAlpha = 0.7 + pulse * 0.25;
      ctx.fillRect(sky + x - 2, y - 1, 4, 1.6);
      this.stamp(ctx, this.glows.amber, sky + x, y, 10, 0.28 + pulse * 0.2, true);
    }
    ctx.globalAlpha = 1;
    // Keep the skiers on the snow even when the camera leans on a fast return.
    for (let i = 0; i < 3; i++) {
      const u = (this.clock / PISTE.DESCENT + i / 3) % 1;
      const n = u * PISTE.STEPS;
      const j = Math.floor(n),
        a = plan.run[j],
        d = plan.run[j + 1];
      const turn = u * 15 + i;
      const x = sky + a.x + (d.x - a.x) * (n - j) + Math.sin(turn) * a.radius * 0.55;
      const y = a.y + (d.y - a.y) * (n - j);
      const lean = Math.cos(turn) * 1.6;
      const size = 0.66 + u * 0.63;
      ctx.globalAlpha = Math.min(1, u * 22, (1 - u) * 8);
      ctx.fillStyle = '#28213d';
      ctx.fillRect(x - 3, y, 6, 1);
      ctx.fillRect(x - 1, y - size * 3, 2, size * 3);
      ctx.fillRect(x + lean - 1, y - size * 7, 2, 2);
      ctx.fillStyle = i === 1 ? '#48bfdd' : '#ec668b';
      ctx.fillRect(x + lean * 0.5 - 1.6, y - size * 5, 3.2, size * 3);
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

    const forest = -MARGIN + cam * DEPTH.FOREST;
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

    const b = -MARGIN + cam * DEPTH.BANK;
    this.drawPlane(ctx, 'bank', plan, b);
    for (const [x, y] of plan.glows)
      this.stamp(ctx, this.glows.amber, b + x, y, 14, 0.18 * lights, true);
    const hall = plan.hall;
    this.league.hall(ctx, b + hall.x, hall.y, hall.w, hall.h, this.clock);
    const signX = b + hotel.x + hotel.w * 0.39;
    const signY = hotel.y + 14;
    ctx.fillStyle = PAL.CYAN;
    ctx.beginPath();
    ctx.arc(signX + 21, hotel.y - 26 - 4 * Math.abs(Math.sin(this.clock * 2)), 1.9, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#301936';
    ctx.lineWidth = 1.7;
    for (const side of SIDES) {
      ctx.beginPath();
      const open = heat > 0.65 || (side === 1 && this.clock % 7 > 6.56);
      ctx.arc(signX + side * 6, hotel.y - 13, open ? 1.5 : 2.8, open ? 0 : Math.PI, TWO_PI);
      if (open) {
        ctx.fillStyle = '#301936';
        ctx.fill();
      } else ctx.stroke();
    }
    this.neonText(
      ctx,
      0,
      SIGN_TEXT,
      signX,
      signY,
      plan.isPortrait ? 17 : 19,
      PAL.PINK,
      this.glows.pink,
      neon,
      scale,
    );
    const vx = b + hotel.x + hotel.w + 2;
    const vy = hotel.y + 62;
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
    const bathers = -MARGIN + cam * DEPTH.BATHERS;
    this.renderWater(ctx, plan, b, bathers, time, neon, lights);
    // A low cloud rolls along the shore. Colour comes from the two signs.
    for (let i = 0; i < STEAM.BANK_PUFFS; i++) {
      const u = (i + 0.5) / STEAM.BANK_PUFFS;
      const x = b + X(plan, u) + Math.sin(time * 0.49 + i * 1.7) * 16;
      const y =
        bank + 22 + Math.sin(time * 0.73 + i) * 7 + H * 0.09 * Math.pow(Math.abs(u - 0.5) * 2, 3);
      const hue = u < 0.29 ? this.glows.pink : u > 0.7 ? this.glows.cyan : this.glows.steam;
      const w = 62 + 17 * Math.cos(i * 13 + time * 0.56);
      this.stamp(
        ctx,
        hue,
        x,
        y,
        w,
        (0.23 + 0.08 * heat + 0.06 * pulse) * (0.5 + Math.abs(u - 0.5)),
        true,
        0.39,
      );
      this.stamp(ctx, this.glows.steam, x + 9, y - 14, w * 0.83, 0.21, false, 0.23);
      if (i % 3 === 0) {
        // Narrow wisps peel off the fog bank before dispersing above it.
        for (let j = 0; j < 7; j++) {
          const phase = (time * 0.21 + i * 0.23 + j * 0.037) % 1;
          const dx = Math.sin(phase * 8 + i) * 9 + phase * 14;
          this.stamp(
            ctx,
            this.glows.steam,
            x + dx,
            y - phase * 74,
            6 + phase * 19,
            0.145 * (1 - phase),
            false,
            1.52,
          );
        }
      }
    }
    this.renderBathers(ctx, plan, bathers, time, pulse, neon, ballX, ballY);
    this.league.draw(
      ctx,
      bathers + MARGIN + W / 2,
      H * plan.bathers[1].y,
      isRotated ? RAFT.PORTRAIT_SCALE : 1,
      this.clock,
      this.dive >= 0,
      lights,
    );
    // Steam over the water, thinner over the court's middle, pink near the sign
    const steam = -MARGIN + cam * DEPTH.STEAM;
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
    const front = -MARGIN + cam * DEPTH.FRONT;
    this.drawPlane(ctx, 'front', plan, front);
    ctx.fillStyle = '#3a3a46';
    ctx.beginPath();
    for (const side of SIDES) {
      const cx = front + boom.x + side * 22;
      ctx.moveTo(cx + 6 + pulse * 1.8, boom.y - 7);
      ctx.arc(cx, boom.y - 7, 6 + pulse * 1.8, 0, TWO_PI);
    }
    ctx.fill();
    ctx.fillStyle = '#0c0c12';
    ctx.beginPath();
    for (const side of SIDES) {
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
    const flakes = -MARGIN + cam * DEPTH.FLAKES;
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
      ctx.globalAlpha = heat * 0.108;
      ctx.fillStyle = '#d43072';
      ctx.fillRect(0, 0, W, H);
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
    const { height: H, bank, horizon, hotel, door, spout } = plan;
    // Only the hotel casts a tall reflection. Crop each strip to the inlet
    // instead of masking a full-width copy of the shore on every frame.
    const cached = this.cache.get('bank');
    if (cached) {
      const slices = 16;
      const sliceH = (bank - horizon + 20) / slices;
      const scale = cached.scale;
      const rows = Math.round(sliceH * scale);
      const right = Math.round((hotel.x + hotel.w + 98) * scale);
      for (let i = 0; i < slices; i++) {
        const to = bank + 7 + i * sliceH * 0.9;
        const inset = Math.max(0, 1 - Math.cbrt((to - bank) / (H * 0.102)));
        const left = Math.round((MARGIN + plan.width * inset * 0.5) * scale);
        const wobble = Math.sin(time * 1.4 + i * 0.8) * (1 + i * 0.35);
        const from = Math.round((bank - cached.top) * scale) - (i + 1) * rows;
        ctx.globalAlpha = 0.19 - i * 0.006;
        ctx.drawImage(
          cached.canvas,
          left,
          from,
          right - left,
          rows,
          Math.round((b + wobble) * scale + left) / scale,
          Math.round(to * scale) / scale,
          (right - left) / scale,
          rows / scale,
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
    const start = bank + (color === PAL.CYAN ? 10 : 24);
    for (let y = start; y < H; y += 4) {
      const k = (y - bank) / (H - bank);
      const w =
        width *
        (0.6 + k) *
        (0.52 + 0.37 * Math.sin(y * 0.5 + time * 3) + 0.11 * Math.sin(y * 11.4));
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

      // The reflection breaks up as it approaches the viewer and disappears on a dive.
      const surface = clamp((waterLine - my) / s, 0, 1);
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k === 3 || k === 4 ? '#ef878e' : '#13142e';
        ctx.globalAlpha = surface * (1 - k / 9) * (k === 3 || k === 4 ? 0.21 : 0.62);
        const width = s * (1.3 - 0.08 * k);
        ctx.beginPath();
        ctx.ellipse(
          mx + Math.sin(k * 2 + time * 3) * k * 0.5,
          waterLine + s * k * 0.114,
          width,
          s * 0.062,
          0,
          0,
          TWO_PI,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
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
        m.player ? offset + MARGIN + plan.width / 2 + this.league.ballX : ballX,
        m.player ? my - 6 : ballY,
      );
      // Arms: fur from the shoulders to the water, hands at the end
      const shoulder = my + s * 0.75;
      if (m.baby) {
        this.arm(ctx, s, mx + s * 0.9, shoulder, mx + s * 1.25, my - s * 0.05 + startle * s * 0.4);
        this.arm(ctx, s, mx - s * 0.9, shoulder, mx - s * 0.55, waterLine - s * 0.1);
      } else if (m.lean) {
        this.arm(ctx, s, mx + s * 0.9, shoulder, mx + s * 1.7, shoulder - s * 0.25);
        this.arm(ctx, s, mx + s * 0.6, shoulder + s * 0.1, mx + s * 1.45, shoulder - s * 0.05);
      } else if (!m.player) {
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
    ctx.scale(s * (1 - 0.055 * Math.abs(pose.lookX)), s * (mood === 'sleep' ? 0.93 : 1));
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

  public get cacheBytes(): number {
    let bytes = this.league.cacheBytes;
    for (const plane of this.cache.values()) {
      if (plane) bytes += plane.canvas.width * plane.canvas.height * 4;
    }
    for (const sprite of [...Object.values(this.glows), ...this.signs]) {
      if (sprite?.canvas) bytes += sprite.canvas.width * sprite.canvas.height * 4;
    }
    return bytes;
  }

  public releaseCache(): void {
    for (const plane of this.cache.values()) {
      if (plane) plane.canvas.width = plane.canvas.height = 0;
    }
    this.cache.clear();
    this.league.releaseCache();
    for (const sign of this.signs) {
      if (sign?.canvas) sign.canvas.width = sign.canvas.height = 0;
    }
    this.signs.length = 0;
    for (const glow of Object.values(this.glows)) {
      if (glow.canvas) glow.canvas.width = glow.canvas.height = 0;
      glow.canvas = glow.gradient = null;
    }
    this.face = null;
    this.cachedScale = -1;
  }

  public prepareNext(ctx: CanvasRenderingContext2D, portrait: boolean): void {
    this.prepareCache(portrait, scaleOf(ctx), 1);
  }

  /** A direct entry finishes whatever the channel surf has not painted yet. */
  private prepareCache(isRotated: boolean, scale: number, count = PLANE_IDS.length): void {
    if (this.cachedScale !== scale || this.cachedPortrait !== isRotated) {
      this.releaseCache();
      this.cachedScale = scale;
      this.cachedPortrait = isRotated;
      this.league.prepare(scale, newCanvas);
    }
    const plan = this.plans[isRotated ? 1 : 0];
    const end = Math.min(PLANE_IDS.length, this.cache.size + count);
    for (let i = this.cache.size; i < end; i++) {
      const id = PLANE_IDS[i];
      const [from, bottom] = PLANES[id].rows(plan);
      // From a whole pixel of the layer, so it is copied plainly
      const top = Math.floor(from * scale) / scale;
      const height = Math.ceil((bottom - top) * scale) / scale;
      const canvas = newCanvas(plan.planeWidth * scale, height * scale);
      const g = canvas?.getContext('2d');
      if (!canvas || !g) {
        this.cache.set(id, null);
        continue;
      }
      g.scale(scale, scale);
      g.translate(0, -top);
      PLANES[id].paint(g, plan);
      this.cache.set(id, { canvas, top, height, scale });
    }
  }

  /** A still plane at its offset: its canvas, or painted straight where it has none. */
  private drawPlane(ctx: CanvasRenderingContext2D, id: PlaneId, plan: Plan, x: number): void {
    const cached = this.cache.get(id);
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
    aspect = 1,
  ): void {
    if (alpha <= 0.005 || r <= 0) return;
    if (!glow.canvas && !glow.gradient) this.paintGlow(ctx, glow);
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
      if (sign?.canvas) sign.canvas.width = sign.canvas.height = 0;
      sign = { text, size, color, canvas: this.paintSign(text, size, color, scale), scale };
      this.signs[slot] = sign;
    }
    const a = Math.min(1, alpha);
    if (sign.canvas) {
      const w = sign.canvas.width / scale;
      const h = sign.canvas.height / scale;
      ctx.globalAlpha = a;
      ctx.drawImage(
        sign.canvas,
        Math.round((x - w / 2) * scale) / scale,
        Math.round((y - h / 2) * scale) / scale,
        w,
        h,
      );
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

const signFont = (size: number) => `800 ${size}px ${SIGN_FONT}`;
const Z_FONT = `700 10px ${SIGN_FONT}`;
