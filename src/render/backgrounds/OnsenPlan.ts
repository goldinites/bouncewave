import { placeRow, scatterRow } from '@/scenes/ScenePlacement';
import { SceneLayout, sceneLayout } from '@/scenes/SceneLayers';
import { Boulder, WindowPane } from '@/scenes/ScenePrimitives';
import { RippleSource, WaterReflection } from '@/scenes/Water';
import { RAFT } from '@/render/backgrounds/OnsenLeague';
import { OnsenArt } from '@/render/backgrounds/OnsenArt';
import { MARGIN, DEPTH, PISTE } from '@/render/backgrounds/OnsenStyle';
const CURTAINS = ['#ffcf86', '#ffb0c8', '#ffd8a0', '#c8f0e8'] as const;
export type Mood = 'calm' | 'grumpy' | 'sleep';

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

export interface HotelWindow extends WindowPane {
  /** Who stands at a lit window: someone in a yukata, a macaque peeking in, or no one. */
  who: 'none' | 'guest' | 'monkey';
}

/**
 * Everything one orientation's picture is made of, scattered once at random when the background
 * is made, so painting it again (a new resolution, the other orientation) gives the same picture.
 */
export interface Plan extends SceneLayout {
  art: OnsenArt;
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
  reflection: WaterReflection;
  rippleSources: readonly RippleSource[];
  /** Lit windows a glow is laid over, every few of them. */
  glows: [number, number][];
  /** The vertical sign's top and its letters' cell, px. */
  signCell: number;
}

export const X = (plan: Plan, share: number) => MARGIN + share * plan.width;

/** A ridge line from a sum of sines: smooth, mountain-like, the same every time. */
export const ridgeY = (x: number, base: number, amp: number, seed: number) =>
  base -
  amp *
    (0.55 * Math.sin(x * 0.006 + seed) +
      0.3 * Math.sin(x * 0.017 + seed * 2.3) +
      0.15 * Math.sin(x * 0.041 + seed * 5.1));

export const RIDGE_NEAR_SEED = 4.1;
export const nearRidge = (plan: Plan) => ({
  base: plan.horizon + plan.height * 0.03,
  amp: plan.height * 0.09,
});

export const CABLE_MARGIN = 40; // px beyond the plane at each end
/** The gondola's cable across the sky, sagging a little in the middle. */
export const cableY = (plan: Plan, x: number) => {
  const { height: H, isPortrait: P, planeWidth } = plan;
  const a = H * 0.012;
  const b = H * (P ? 0.17 : 0.199);
  const u = (x + CABLE_MARGIN) / (planeWidth + CABLE_MARGIN * 2);
  return a + (b - a) * u + Math.sin(u * Math.PI) * H * 0.021;
};

export function makePlan(isPortrait: boolean, art: OnsenArt, random: () => number): Plan {
  const P = isPortrait;
  const layout = sceneLayout(isPortrait, MARGIN);
  const { width: W, height: H, planeWidth } = layout;
  const horizon = H * (P ? 0.27 : 0.32);
  const forestBase = H * (P ? 0.475 : 0.54);
  const bank = H * (P ? 0.535 : 0.59);
  const at = (share: number) => MARGIN + share * W;
  const hotelSize = P ? { w: 210, h: 220 } : { w: 236, h: 176 };
  const hotel = { x: at(P ? -0.008 : -0.01), y: bank - hotelSize.h + 6, ...hotelSize };

  const spout = { x: at(P ? 0.8 : 0.78), y: bank - 20 };
  const bathers = makeBathers(W, H, P);
  const plan: Plan = {
    art,
    ...layout,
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
    spout,
    boom: { x: at(P ? 0.15 : 0.098), y: H - (P ? 44 : 40) },
    vend: { x: at(1) - (P ? 72 : 79), y: 0, w: P ? 38 : 45, h: P ? 84 : 88 },
    bathers,
    // Source zero is the spout. The bathers follow in the same order in both layouts.
    rippleSources: [
      { x: spout.x - 16, y: bank + 18, radius: 6, depth: DEPTH.BANK },
      ...bathers.map((m) => ({
        x: at(m.x),
        y: H * m.y + m.size * 0.8,
        radius: m.size * 1.3,
        depth: DEPTH.BATHERS,
      })),
    ],
    // Only the hotel casts a tall reflection. Crop the strips to the inlet.
    reflection: new WaterReflection({
      line: bank,
      height: bank - horizon + 20,
      slices: 16,
      gap: 7,
      compression: 0.9,
      left: (y) => at(Math.max(0, 1 - Math.cbrt((y - bank) / (H * 0.102))) * 0.5),
      right: hotel.x + hotel.w + 98,
      opacity: 0.19,
      fade: 0.006,
      wobble: { rate: 1.4, phase: 0.8, amplitude: 1, growth: 0.35 },
    }),
    hall: { x: hotel.x + 6, y: bank - (P ? 139 : 107), w: P ? 157 : 175, h: P ? 32 : 27 },
    glows: [],
    signCell: P ? 22 : 24,
  };
  plan.vend.y = H - plan.vend.h - 31;

  for (let i = 0; i < 180; i++) {
    plan.stars.push({
      x: random() * planeWidth,
      y: random() * horizon * 0.8,
      alpha: 0.2 + random() * 0.6,
      size: random() > 0.93 ? 1.6 : 0.9,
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

  const grove = { start: -10, end: planeWidth + 20 };
  scatterRow({ ...grove, step: 16, spread: 18 }, random, (x) => {
    plan.backCedars.push({ x, height: H * (0.14 + random() * 0.09) });
  });
  // The near cedars thin out over the court's middle and behind the hotel
  scatterRow({ ...grove, step: 22, spread: 34 }, random, (x) => {
    const f = (x - MARGIN) / W;
    const calm = Math.exp(-(((f - 0.52) / 0.15) ** 2));
    if (random() < calm * 0.85) return;
    if (x > hotel.x - 20 && x < hotel.x + hotel.w + 10 && random() < 0.7) return;
    plan.frontCedars.push({ x, height: H * (0.2 + random() * 0.14) * (1 - calm * 0.35) });
  });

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
    placeRow({ start: hotel.x + 6, step: colW, count: cols }, (x) => {
      const r = random();
      const win: HotelWindow = {
        x,
        y: fy + 3,
        w: colW - (f === 0 ? 2 : 6),
        h: floorH - 9,
        kind: r > 0.45 ? 'lit' : r > 0.38 ? 'tv' : 'dark',
        curtain: CURTAINS[0],
        who: 'none',
      };
      if (win.kind === 'lit') {
        win.curtain = CURTAINS[Math.floor(random() * CURTAINS.length)];
        const who = random();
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
    });
    if (f < rows - 1 && random() > 0.4) {
      const floor = plan.floors[f % floors];
      plan.balconyPots.push([hotel.x + 10 + random() * (floor.width - 20), floor.y + floorH - 9]);
    }
  }
  for (let ix = hotel.x; ix < hotel.x + hotel.w; ix += 4 + random() * 5) {
    plan.roofIcicles.push(ix, 3 + random() * 9);
  }

  // Boulders round the pool, big and small at an uneven pace, drifts of snow between them
  const boulder = (x: number, y: number, rw: number, rh: number, drift: boolean): Boulder => {
    const icicles: number[] = [];
    for (let ix = x - rw * 0.6; ix < x + rw * 0.6; ix += 5 + random() * 6) {
      icicles.push(ix, 3 + random() * 9);
    }
    return { x, y, rw, rh, icicles, drift };
  };
  for (let x = -20; x < planeWidth + 30;) {
    const big = random() > 0.7;
    const rw = big ? 40 + random() * 30 : 14 + random() * 22;
    const rh = big ? 18 + random() * 12 : 8 + random() * 10;
    plan.boulders.push(boulder(x + rw, bank + rh * 0.25 + (big ? 2 : 0), rw, rh, random() > 0.5));
    x += rw * (1.2 + random() * 1.3) + (random() > 0.8 ? 30 : 0);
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
