import { MonkeyLeagueHeat, smooth } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueHeat';
import { Plan } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import { facet as shape } from '@/scenes/composition/ScenePrimitives';
import { SpriteSet } from '@/scenes/assets/SpriteSet';
import { gameFont } from '@/shared/fonts';

// The league uses KŌSEI blades. PRISM rentals have a hollow rim and a translucent membrane.
const { sin, cos, abs, min, max, PI: pi } = Math;
type Brush = CanvasRenderingContext2D;
const ORANGE = '#ff842b',
  BLUE = '#6aa4ff';
const BLADES = [ORANGE, BLUE] as const;
const RENTALS = ['#7ddfc2', '#b69bff', '#ffd17c'] as const;
const SIDES = [-1, 1] as const;
const INK = '#17162e';
const RALLY = {
  CROSSING: 1.06, // seconds between hits
  REACH: 76, // px from the centre of the floating court
  FALL: 0.52, // seconds until the little ball hits the water
  RECOVER: 1.6, // seconds before play resumes
};
export const RAFT = {
  OFFSET: 124,
  SIZE: 28,
  PORTRAIT_SCALE: 0.81,
  INSET: 58,
  PORTRAIT_INSET: 110,
} as const;

function oval(g: Brush, x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  g.fill();
}
function box(g: Brush, x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}
function stroke(
  g: Brush,
  c: string,
  width: number,
  x: number,
  y: number,
  x2: number,
  y2: number,
  x3?: number,
  y3?: number,
) {
  g.strokeStyle = c;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x2, y2);
  if (x3 !== undefined && y3 !== undefined) g.lineTo(x3, y3);
  g.stroke();
}
function label(g: Brush, name: string, x: number, y: number, size: number, c: string) {
  g.textAlign = 'center';
  g.fillStyle = c;
  g.font = gameFont(800, size);
  g.fillText(name, x, y);
}

// Bake the coloured bloom and white-hot bevel into the scenery or a moving blade sprite.
export function paintBlade(g: Brush, x: number, y: number, size: number, angle: number, c: string) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(size, size);
  // Leave the neck exposed above the fingers.
  const light = g.createRadialGradient(0, -10, 7, 0, -10, 19);
  light.addColorStop(0, c + '92');
  light.addColorStop(1, c + '00');
  g.fillStyle = light;
  g.fillRect(-19, -29, 38, 38);
  shape(g, INK, -5, -3, 5, -3, 2.4, 5, 3.2, 17, -3.2, 17, -2.4, 5);
  shape(g, '#f2c08a', -4, -2, 4, -2, 1.8, 5, 2.1, 16, -2.1, 16, -1.8, 5);
  box(g, -1.9, 8, 3.8, 7, '#413252');
  box(g, -2.4, 15, 4.8, 1.6, c);
  oval(g, 0, -9, 9.5, 10.6, INK);
  oval(g, 0, -10, 9.5, 10.5, c);
  g.lineWidth = 1.15;
  g.strokeStyle = '#fff3d4';
  g.stroke();
  const face = g.createLinearGradient(-5, -19, 5, -1);
  face.addColorStop(0, c);
  face.addColorStop(1, c === BLUE ? '#324dba' : '#b33328');
  g.fillStyle = face;
  g.beginPath();
  g.ellipse(0, -10, 8.2, 9, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 3; i++) stroke(g, '#fff6dcbf', 1.1, -1 + i * 2, -4, 3 + i * 1.6, -10);
  stroke(g, '#ffffffaa', 1.4, -6, -14, -3, -17);
  g.restore();
}

export function paintRental(g: Brush, x: number, y: number, w: number, portrait: boolean) {
  g.save();
  g.translate(x, y);
  box(g, 1, 6, w - 2, 16, '#222743');
  label(g, 'PRISM', w / 2, 18, portrait ? 8.5 : 10, '#b7f4e3');
  box(g, 3, 23, w - 6, 32, INK);
  for (let i = 0; i < RENTALS.length; i++) {
    const px = 9 + (i * (w - 18)) / 2;
    const color = RENTALS[i];
    const radius = portrait ? 3.8 : 4.7;
    box(g, px - 1, 38, 2, 9, '#918dab');
    box(g, px - 1.5, 45, 3, 2, color);
    oval(g, px, 34, radius, radius + 1, color + '38');
    g.lineWidth = 1.6;
    g.strokeStyle = color;
    g.stroke();
    stroke(g, color + 'a0', 0.8, px - 2, 36, px + 2, 32);
    box(g, px - 3, 51, 6, 1, color);
  }
  box(g, 5, 56, w - 10, 12, '#302143');
  label(g, 'RENT', w / 2, 65, 8, '#85e8fa');
  stroke(g, '#acd6f34f', 2, 4, 40, 16, 24);
  box(g, 7, 70, w - 14, 6, '#171627');
  g.restore();
}

export function paintBag(g: Brush, x: number, y: number, scale: number) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  oval(g, 0, 2, 42, 5, '#130e28');
  paintBlade(g, -12, -30, 1.1, -0.48, ORANGE);
  paintBlade(g, 9, -31, 1.1, 0.32, BLUE);
  g.strokeStyle = '#14122c';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-12, -32, 23, 19, 4);
  g.stroke();
  const fabric = g.createLinearGradient(0, -24, 0, 0);
  fabric.addColorStop(0, '#705775');
  fabric.addColorStop(1, '#201831');
  g.fillStyle = fabric;
  g.beginPath();
  g.roundRect(-33, -23, 67, 24, 7);
  g.fill();
  g.strokeStyle = '#ee887f';
  g.lineWidth = 1.6;
  g.stroke();
  box(g, -23, -20, 7, 18, '#3f3253');
  for (let j = 0; j < 3; j++) stroke(g, '#f47960', 2, 14 + j * 4, -5, 21 + j * 4, -17);
  label(g, 'KŌSEI', -3, -8, 7.5, '#eec7aa');
  box(g, -28, -20, 6, 2, '#ffbd73');
  oval(g, -38, -2, 3, 3, '#bf9c77');
  g.restore();
}

export function paintHall(g: Brush, x: number, y: number, width: number, h: number) {
  g.save();
  g.translate(x, y);
  const windows = g.createLinearGradient(0, 0, 0, h);
  windows.addColorStop(0, '#783052');
  windows.addColorStop(0.65, '#ef996e');
  windows.addColorStop(1, '#8b3c58');
  box(g, 0, 0, width, h, INK);
  g.fillStyle = windows;
  g.fillRect(2, 2, width - 4, h - 4);
  for (let j = 0; j < 4; j++) {
    const p = (width * j) / 4;
    box(g, p, 0, 2, h, '#402035');
    box(g, p + 3, 3, 2, h - 5, '#fff2e52d');
    stroke(g, INK, 1, p + width / 8, 0, p + width / 8, 4);
    box(g, p + width / 8 - 5, 4, 10, 1.6, '#ffdba6');
  }
  box(g, 0, h - 2, width, 3, '#261631');
  for (let j = 0; j < width; j += 6) box(g, j, h - 7, 1, 6, '#261631');
  box(g, 0, h - 8, width, 1.5, '#512137');
  g.restore();
}

// The hand leads the racket into contact. The head and shoulders recover more slowly.
function swing(phase: number, d: number) {
  const t = ((phase + (d < 0 ? 1 : 0)) % 2) - 1;
  const load = smooth(-0.62, -0.21, t) * (1 - smooth(-0.21, 0, t));
  const reach = smooth(-0.21, 0.13, t) * (1 - smooth(0.16, 0.68, t));
  const lean = smooth(-0.32, 0.08, t) * (1 - smooth(0.09, 0.77, t));
  return { load, reach, lean, hit: 1 - smooth(0, 0.19, abs(t)) };
}
function volley(g: Brush, phase: number, range: number, y: number, rise: number, size: number) {
  const f = phase % 1,
    d = phase < 1 ? 1 : -1;
  for (let j = 4; j >= 0; j--) {
    const t = max(0, f - j * 0.019);
    oval(
      g,
      d * range * (2 * t - 1),
      y - 4 * rise * t * (1 - t),
      size * (1 - j * 0.16),
      size * (1 - j * 0.16),
      j ? '#ffd69156' : '#ffeba6',
    );
  }
  if (f < 0.21) {
    g.save();
    g.globalAlpha *= 1 - f / 0.21;
    for (const a of [-1, 0, 1]) {
      const r = size * (1.9 + f * 10);
      stroke(
        g,
        '#ffeac5',
        size * 0.61,
        -d * (range - r * cos(a)),
        y + r * sin(a),
        -d * (range - (r + size) * cos(a)),
        y + (r + size) * sin(a),
      );
    }
    g.restore();
  }
}
// The small rally runs on the background clock. A real goal interrupts it, and a
// victory keeps the right-hand racket submerged until its owner surfaces.
export class MonkeyLeagueMatch {
  private progress = 0;
  get phase() {
    return this.progress;
  }
  private age: number = RALLY.RECOVER;
  private dropped = 0;
  public readonly blades = new SpriteSet([ORANGE, BLUE] as const, {
    width: 48,
    height: 48,
    pivotX: 24,
    pivotY: 30,
    paint: (g, color) => paintBlade(g, 0, 0, 1, 0, color),
  });

  public get ballX() {
    return RALLY.REACH * (1 - 2 * Math.abs(this.phase - 1));
  }
  public pose(d: number, diving: boolean) {
    return diving || this.age < RALLY.RECOVER
      ? { load: 0, lean: 0, reach: 0, hit: 0 }
      : swing(this.phase, d);
  }
  get playing() {
    return this.age >= RALLY.RECOVER;
  }
  public drop() {
    this.dropped = this.ballX;
    this.age = 0;
  }
  public advance(dt: number, diving: boolean, speed = 1) {
    this.age += dt;
    if (!diving && this.age >= RALLY.RECOVER)
      this.progress =
        (this.phase + (Math.min(dt, this.age - RALLY.RECOVER) * speed) / RALLY.CROSSING) % 2;
  }
  public audience(g: Brush, p: Plan, b: number, s: MonkeyLeagueHeat) {
    const time = s.time;
    let index = 0;
    g.save();
    g.translate(b, 0);
    for (const room of p.windows) {
      if (
        room.who !== 'none' ||
        (room.y + room.h > p.hall.y + 3 && room.y < p.hall.y + p.hall.h - 3)
      )
        continue;
      const j = index++;
      const { x, y, w, h, kind } = room;
      const offset = ((j * 7) % 13) / 13;
      const lit = smooth(0.03 + offset * 0.39, 0.25 + offset * 0.39, s.heat);
      if (!lit) continue;
      const height = h - 6;
      if (kind !== 'lit') {
        g.globalAlpha = 0.87 * lit;
        g.fillStyle = j % 2 ? '#ffbf74' : '#ffa379';
        g.fillRect(x + 1, y + 1, w - 2, height);
        g.fillStyle = '#9f4d4a';
        g.fillRect(x + 1, y + 1, w * 0.2, height);
        g.fillRect(x + w * 0.8, y + 1, w * 0.2 - 1, height);
      }
      const guest = smooth(0.28 + offset * 0.36, 0.52 + offset * 0.36, s.heat);
      if (!guest) continue;
      g.save();
      g.globalAlpha = 0.98 * guest;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.rect(x + 1, y + 1, w - 2, height);
      g.clip();
      const t = (this.phase + 2 - (j % 2) - 0.08 - offset * 0.26) % 2;
      const cheer = s.build * smooth(0, 0.23, t) * (1 - smooth(0.46, 1.08, t));
      const sway = sin(j + time * 2) * 0.7 + cos(pi * this.phase) * 1.1;
      g.translate(x + w * 0.5, y + height + 1 + (1 - guest) * 12);
      g.scale(min(w / 17, height / 18), min(w / 17, height / 18));
      const cx = sway,
        cy = -9 - 2 * cheer + sin(t * 3 * pi) * cheer * 0.55;
      stroke(g, INK, 6, 0, 1, cx, cy + 4);
      oval(g, cx, cy, 2.85, 3.15, INK);
      if (j % 3 === 0) oval(g, cx + 2, cy - 2, 1.6, 1.6, INK);
      const clap = (0.5 + 0.5 * cos(6 * pi * t)) * cheer;
      const scarf = j % 3 === 1;
      const lift = scarf ? 0.52 + 0.48 * cheer : cheer;
      for (const d of SIDES) {
        const hx = j % 3 === 0 ? cx + d * (4.5 - 3.8 * clap) : cx + d * (4.8 + 1.6 * lift);
        const hy = j % 3 === 0 ? cy + 5 - cheer : cy + 7 - 12 * lift + d * cheer * sin(t * 8);
        stroke(
          g,
          INK,
          1.95,
          cx + d * 2,
          cy + 5,
          cx + d * (5 + lift),
          cy + 7 - (j % 3 === 0 ? 0 : 6 * lift),
          hx,
          hy,
        );
        oval(g, hx, hy, 1.25, 1.3, INK);
      }
      if (scarf) {
        const top = cy + 7 - 12 * lift,
          angle = cheer * sin(t * 8);
        stroke(
          g,
          j % 2 ? '#347bda' : '#da452e',
          2.8,
          cx - 7,
          top - angle,
          cx,
          top + 1,
          cx + 7,
          top + angle,
        );
        for (const d of SIDES)
          stroke(g, '#ffe8b2', 1, cx + d * 4, top - 1 + d * angle, cx + d * 4, top + 1 + d * angle);
      }
      g.restore();
    }
    g.restore();
  }
  public hall(g: Brush, x: number, y: number, w: number, h: number, clock: number) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < 2; i++) {
      const phase = (clock * (i ? 1.09 : 1.26) + i * 0.73) % 2;
      g.save();
      g.translate(x + w * (0.26 + 0.48 * i), y + h - 7);
      box(g, -18, -5, 36, 3, '#193458');
      box(g, -15, -18, 30, 13, '#1c173b88');
      box(g, -15, -18, 15, 1, ORANGE);
      box(g, 0, -18, 15, 1, BLUE);
      for (let j = 0; j < 3; j++) box(g, 0, -17 + j * 4, 0.7, 2, '#dcd3ea');
      for (const d of SIDES) {
        const { load, reach, lean } = swing(phase, d);
        g.save();
        g.scale(d, 1);
        const hip = 29 + 2 * load - 2 * lean,
          knee = -3 + 2 * load - lean,
          shoulder = 27 + 3 * load - 4 * lean,
          sy = knee - 6;
        stroke(g, INK, 2.4, 22, 4, hip - 5, knee + 2, hip, knee);
        stroke(g, INK, 2.4, hip, knee, hip + 4, knee + 3, 35, 4);
        stroke(g, INK, 2, shoulder, sy, shoulder + 5, sy + 2, 36, sy + lean * 3);
        stroke(g, INK, 5, hip, knee, shoulder, sy);
        oval(g, shoulder - 1.6, sy - 4.9, 2.9, 3.2, INK);
        const a = 0.24 + 0.39 * reach - 0.18 * load,
          px = 22 + 2 * load - 2 * reach,
          py = -5 + load - 3 * reach;
        stroke(g, INK, 2.1, shoulder, sy, shoulder - 1, sy + 4, px, py);
        this.blades.draw(g, d < 0 ? ORANGE : BLUE, px - 3.5 * sin(a), py - 3.5 * cos(a), 0.32, -a);
        g.restore();
      }
      volley(g, phase, 14, -12, 4, 1.35);
      g.restore();
    }
    g.restore();
  }
  public draw(g: Brush, x: number, y: number, scale: number, time: number, diving: boolean) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    const lift = 1.6 * Math.sin(time * 2.35);
    oval(g, 0, 27, 105, 6, '#0e122680');
    for (let i = 0; i < 11; i++) {
      const dx = 4 * Math.sin(i * 5 + time * 3),
        w = 69 + 10 * Math.sin(i * 8);
      g.globalAlpha = 0.26 - i * 0.019;
      box(g, dx - w, 27 + i * 2, w * 2, 1.3, i % 2 ? BLUE : ORANGE);
    }
    g.globalAlpha = 1;
    g.translate(0, lift);
    box(g, -82, 11, 164, 9, '#17182f');
    box(g, -74, 5, 148, 6, '#241e36');
    box(g, -79, -25, 158, 35, '#0f13395c');
    for (const d of SIDES) {
      const i = d < 0 ? 0 : 1,
        c = BLADES[i];
      const { load, reach, lean, hit: flick } = this.pose(d, diving);
      oval(g, 61 * d, 21, 19, 6, '#372137');
      oval(g, 61 * d, 19, 19, 6, '#c45b50');
      box(g, d * 61 - 8, 16, 4, 7, '#eec495');
      box(g, d * 61 + 5, 16, 4, 7, '#eec495');
      g.globalAlpha = 0.82;
      stroke(g, c, 1, 0, -25, 79 * d, -25);
      stroke(g, c, 1, 79 * d, -25, 79 * d, 10);
      stroke(g, c, 1, 0, 10, 79 * d, 10);
      for (let j = 0; j < 7; j++) {
        g.globalAlpha = j < 2 + flick * 5 ? 0.8 : 0.25;
        box(g, d * (74 - j * 5), 14, 3, 2, c);
      }
      g.globalAlpha = 1;

      if (diving && d > 0) continue;
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const a = -d * (0.18 + 0.24 * reach - 0.17 * load);
      const px = d * (99 + 4 * load - 7 * reach),
        py = 14 + 4 * load - 4 * reach;
      const arm = [
        d * (111 + 2 * load - 3 * lean),
        14 + load * 2 - lean * 2,
        d * (106 + 3 * load - 5 * lean),
        20 - lean * 2,
        px,
        py,
      ] as const;
      stroke(g, '#42334c', 12, ...arm);
      stroke(g, '#837989', 8, ...arm);
      this.blades.draw(g, c, px + 11 * sin(a), py - 11 * cos(a), 1, a);
      oval(g, px, py, 5, 4, '#db9085');
      stroke(g, '#99596b', 1, px - 3, py - 1, px + 3, py);
      g.restore();
    }
    for (let i = 0; i < 6; i++) box(g, -0.6, -23 + 5.5 * i, 1.2, 3, '#b4b4d285');
    if (this.age < RALLY.RECOVER) this.splash(g);
    else if (!diving) volley(g, this.phase, RALLY.REACH, -8, 12, 2.35);
    g.restore();
  }
  private splash(g: Brush) {
    const dx = this.phase < 1 ? 1 : -1;
    const x = this.dropped * 0.64 + dx * 18;
    const t = this.age / RALLY.FALL;
    if (t < 1) {
      oval(
        g,
        this.dropped + (x - this.dropped) * t,
        -10 + 42 * t - 24 * Math.sin(Math.PI * t),
        2.6,
        2.6,
        '#efaa56',
      );
      return;
    }
    const u = (this.age - RALLY.FALL) / (RALLY.RECOVER - RALLY.FALL);
    g.globalAlpha = 0.9 * (1 - u);
    g.beginPath();
    g.ellipse(x, 32, 4 + 35 * u, 1 + 6 * u, 0, 0, Math.PI * 2);
    g.lineWidth = 1;
    g.strokeStyle = '#8bbce4';
    g.stroke();
    const q = u * 2.7;
    if (q < 1)
      for (let i = -3; i <= 3; i++)
        oval(
          g,
          x + i * q * 7,
          32 - Math.sin(q * Math.PI) * (13 + 5 * Math.sin(i * 7)),
          0.9,
          1.3,
          '#9bdbef',
        );
    oval(g, x + dx * 13 * u, 31 + Math.sin(11 * u), 2.5, 1.8, '#f3b75b');
    g.globalAlpha = 1;
  }
}
