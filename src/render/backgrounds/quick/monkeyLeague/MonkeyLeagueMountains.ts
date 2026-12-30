import { sceneLayout } from '@/scenes/SceneLayers';
import { halo, rgba } from '@/scenes/effects/SceneLighting';
import { facet, verticalGradient as vgrad } from '@/scenes/composition/ScenePrimitives';
import {
  Plan,
  X,
  nearRidge,
  ridgeY,
  RIDGE_NEAR_SEED,
  cableY,
  CABLE_MARGIN,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import {
  PAL,
  MARGIN,
  PISTE,
  SIDES,
  grain,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueStyle';
const PORTRAIT_ALPS = { SCALE: 1.2, SUMMIT: 0.66, OFFSET_Y: 20 } as const; // scale, width fraction, px
type Brush = CanvasRenderingContext2D;
function alps(plan: Plan) {
  const { isPortrait } = plan;
  // Crop the landscape skyline around the main summit so slopes and snow keep their proportions.
  const landscape = sceneLayout(false, MARGIN);
  const scale = isPortrait ? PORTRAIT_ALPS.SCALE : 1;
  const H = landscape.height * scale;
  const w = landscape.planeWidth * scale;
  const dx = (plan.planeWidth - w) * PORTRAIT_ALPS.SUMMIT;
  const dy = isPortrait ? PORTRAIT_ALPS.OFFSET_Y : 0;
  const peaks = [
    [0, 0.29],
    [0.1, 0.23],
    [0.25, 0.354],
    [0.38, 0.26],
    [0.46, 0.32],
    [0.55, 0.215],
    [0.58, 0.23],
    [PORTRAIT_ALPS.SUMMIT, 0.15],
    [0.74, 0.254],
    [0.79, 0.215],
    [0.86, 0.31],
    [0.94, 0.18],
    [1, 0.253],
  ];
  return { peaks, dx, dy, H, w };
}
function traceSlope(g: Brush | Path2D, left: number, right: number, top: number, bottom: number) {
  for (let k = 0; k <= 32; k++) {
    const t = k / 32;
    const slope = t * t * (3 - 2 * t);
    g.lineTo(left + (right - left) * t, top + (bottom - top) * (0.32 * t + 0.68 * slope));
  }
}
export function skyline(plan: Plan) {
  const { peaks, dx, dy, H, w } = alps(plan);
  const path = new Path2D();
  path.moveTo(0, 0);
  for (let i = 1; i < peaks.length; i++) {
    const [u, a] = peaks[i - 1],
      [v, b] = peaks[i];
    traceSlope(path, dx + u * w, dx + v * w, dy + a * H, dy + b * H);
  }
  path.lineTo(plan.planeWidth, 0);
  path.closePath();
  return path;
}
// The west faces pick up the last rose light. Broken spurs on the shadow side
// make the snow line readable even at the scale of the portrait background.
function paintAlps(g: Brush, plan: Plan) {
  const { forestBase: base } = plan;
  const { peaks, dx, dy, H, w } = alps(plan);
  for (let i = 0; i < peaks.length - 1; i++) {
    const [u, a] = peaks[i],
      [v, b] = peaks[i + 1];
    const left = dx + u * w,
      right = dx + v * w,
      top = dy + a * H,
      bottom = dy + b * H;
    const sun = a > b;
    const foot = left + (sun ? -1 : 1) * H * 0.092;
    // Clip the snow and shadows to one continuous skyline.
    g.save();
    g.beginPath();
    g.moveTo(left, base);
    traceSlope(g, left, right, top, bottom);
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

export function paintSky(g: Brush, plan: Plan): void {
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
    for (let x = -CABLE_MARGIN; x <= LW + CABLE_MARGIN; x += 10) g.lineTo(x, cableY(plan, x) + dy);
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

export function paintForest(g: Brush, plan: Plan): void {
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
