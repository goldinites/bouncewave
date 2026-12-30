import type { StoneMaterial } from '@/scenes/composition/StoneMaterial';
import { halo, rgba } from '@/scenes/effects/SceneLighting';
import {
  Boulder,
  facet,
  paintBoulder as drawBoulder,
  paintIcicles,
  paintLantern,
  paintWindow,
  verticalGradient as vgrad,
} from '@/scenes/composition/ScenePrimitives';
import {
  paintBag,
  paintBlade,
  paintRental,
  paintHall,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueMatch';
import { mixHexColors, TWO_PI } from '@/shared/math';
import { Plan, HotelWindow, X } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import {
  PAL,
  MARGIN,
  SIGN_LETTERS,
  SIDES,
  grain,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueStyle';
const STONE: StoneMaterial = {
  base: PAL.ROCK,
  shadow: PAL.ROCK_SHADE,
  facets: ['#383555', '#252341'],
  rimSide: -1,
  snow: { base: PAL.SNOW, shade: PAL.SNOW_SHADE, light: PAL.SNOW_LIGHT },
};
const LANTERN = {
  glow: '#ff6437',
  caps: '#140d27',
  frame: '#401b2c',
  paper: ['#b03246', '#ffae52', '#ffb14f', '#f57939', '#972541'],
  ribs: '#8c342770',
} as const;
const WINDOWS = {
  dark: mixHexColors(PAL.BUILDING, '#000000', 0.45),
  curtainShade: '#7a4a20',
  screen: '#4ad8ff',
  screenShade: '#1a6a8a',
  ledge: mixHexColors(PAL.BUILDING, '#ffffff', 0.18),
} as const;

const NOREN_FONT = "'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif JP', 'MS Mincho', serif";
type Brush = CanvasRenderingContext2D;
function paintBoulder(g: Brush, b: Boulder) {
  drawBoulder(g, b, STONE, b.x < 280 ? '#fd6c9e' : '#55baca');
}

function paintOccupant(g: Brush, win: HotelWindow) {
  const { x, y, w, h } = win;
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

  for (const win of plan.windows) paintWindow(g, win, WINDOWS, paintOccupant);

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
  paintIcicles(g, plan.roofIcicles, bank - 38, PAL.SNOW_LIGHT);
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
    paintLantern(g, x, bank - 19, 4, LANTERN);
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

export function paintBank(g: Brush, plan: Plan) {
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
    paintLantern(g, x, y - r * 3, r, LANTERN);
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
export function paintFront(g: Brush, plan: Plan) {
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
