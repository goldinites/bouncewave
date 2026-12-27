import { gameFont } from '@/shared/fonts';

// The resort rents the same three KŌSEI blades seen in the hotel and on the floating court.
// They have their own colours so the real paddles keep exclusive use of cyan and magenta.
type Brush = CanvasRenderingContext2D;
const ORANGE = '#ff842b',
  BLUE = '#6aa4ff',
  CORAL = '#ff5542';
const BLADES = [ORANGE, BLUE, CORAL] as const;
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
function stroke(g: Brush, c: string, width: number, x: number, y: number, x2: number, y2: number) {
  g.strokeStyle = c;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x2, y2);
  g.stroke();
}
function shape(g: Brush, c: string, ...xy: number[]) {
  g.beginPath();
  for (let i = 0; i < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1]);
  g.closePath();
  g.fillStyle = c;
  g.fill();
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
  // Leave the neck exposed above the fingers, even at the rental kiosk's scale.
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
  box(g, 1, 6, w - 2, 16, '#35204a');
  label(g, 'KŌSEI', w / 2, 18, portrait ? 8.5 : 10, '#ffc4c9');
  box(g, 3, 23, w - 6, 32, INK);
  for (let i = 0; i < 3; i++) {
    const px = 9 + (i * (w - 18)) / 2;
    paintBlade(g, px, 38, portrait ? 0.48 : 0.55, 0.14, BLADES[i]);
    box(g, px - 4, 51, 8, 1, BLADES[i]);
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

// The small rally runs on the background clock. A real goal interrupts it, and a
// victory keeps the right-hand racket submerged until its owner surfaces.
export class OnsenLeague {
  private phase = 0;
  private age: number = RALLY.RECOVER;
  private dropped = 0;
  private readonly blades: (HTMLCanvasElement | null)[] = [null, null];
  public get cacheBytes(): number {
    return this.blades.reduce(
      (sum, blade) => sum + (blade ? blade.width * blade.height * 4 : 0),
      0,
    );
  }

  public releaseCache(): void {
    for (const blade of this.blades) {
      if (blade) blade.width = blade.height = 0;
    }
    this.blades.fill(null);
  }

  public prepare(scale: number, make: (w: number, h: number) => HTMLCanvasElement | null) {
    this.releaseCache();
    for (let i = 0; i < 2; i++) {
      const sprite = make(48 * scale, 48 * scale);
      this.blades[i] = sprite;
      const g = sprite?.getContext('2d');
      if (g) {
        g.scale(scale, scale);
        paintBlade(g, 24, 30, 1, 0, BLADES[i]);
      }
    }
  }
  public get ballX() {
    return RALLY.REACH * (1 - 2 * Math.abs(this.phase - 1));
  }
  private get ballY() {
    return -6 + (this.phase < 1 ? -1 : 1) * 12 * (1 - Math.abs(2 * (this.phase % 1) - 1));
  }
  public drop() {
    this.dropped = this.ballX;
    this.age = 0;
  }
  public advance(dt: number, diving: boolean) {
    this.age += dt;
    if (!diving && this.age >= RALLY.RECOVER)
      this.phase = (this.phase + Math.min(dt, this.age - RALLY.RECOVER) / RALLY.CROSSING) % 2;
  }
  private blade(g: Brush, i: number, x: number, y: number, s: number, angle: number) {
    const sprite = this.blades[i];
    if (!sprite) {
      paintBlade(g, x, y, s, angle, BLADES[i]);
      return;
    }
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(sprite, -24 * s, -30 * s, 48 * s, 48 * s);
    g.restore();
  }
  public hall(g: Brush, x: number, y: number, width: number, h: number, time: number) {
    for (let i = 0; i < 2; i++) {
      const t = time * 1.27 + i * 0.76;
      const cx = x + width * (0.26 + 0.48 * i),
        cy = y + h - 7;
      for (const d of SIDES) {
        const u = Math.sin(t * Math.PI) * d * 2;
        oval(g, cx + d * 27, cy - 13 + 0.36 * u, 2.7, 3.2, INK);
        stroke(g, INK, 5, cx + d * 27, cy - 10, cx + d * 29, cy - 3);
        stroke(g, INK, 2, cx + d * 28, cy - 9, cx + d * 18, cy - 8 + u);
        this.blade(g, d < 0 ? 0 : 1, cx + d * 16, cy - 6 + u, 0.31, -d * 0.34);
        stroke(g, INK, 2, cx + d * 26, cy - 3, cx + d * 23, cy + 4);
        stroke(g, INK, 2, cx + d * 29, cy - 4, cx + d * 34, cy + 4);
      }
      box(g, cx - 18, cy - 5, 36, 3, '#193458');
      box(g, cx - 15, cy - 18, 30, 13, '#1c173b88');
      box(g, cx - 15, cy - 18, 15, 1, ORANGE);
      box(g, cx, cy - 18, 15, 1, BLUE);
      for (let j = 0; j < 3; j++) box(g, cx, cy - 17 + j * 4, 0.7, 2, '#dcd3ea');
      oval(
        g,
        cx + 28 * (Math.abs((t % 2) - 1) - 0.5),
        cy - 11 - 3 * (1 - Math.abs((t % 1) * 2 - 1)),
        1.1,
        1.1,
        '#ffecb6',
      );
    }
  }

  public draw(
    g: Brush,
    x: number,
    y: number,
    scale: number,
    time: number,
    diving: boolean,
    lights: number,
  ) {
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
      const flick =
        !diving && this.age >= RALLY.RECOVER
          ? ((1 - Math.cos(this.phase * Math.PI) * d) * 0.5) ** 8
          : 0;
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
      if (d > 0 && diving) continue;
      const angle = -d * (0.32 + 0.27 * flick);
      const px = d * (96 - 1.5 * flick);
      const py = 10 + Math.sin(time * 2 + d) * (1 - flick) * 2 + Math.max(0, 1 - this.age * 3) * 5;
      const neckX = px + 11 * Math.sin(angle);
      const neckY = py - 11 * Math.cos(angle);
      // Bend at the elbow below the muzzle so the forehand never covers the expression.
      g.lineCap = 'round';
      stroke(g, '#45364c', 11, d * 110, 19, px, py + 1);
      stroke(g, '#7e7486', 8, d * 110, 18, px, py);
      g.lineCap = 'butt';
      this.blade(g, i, neckX, neckY, 1, angle);
      if (flick > 0.01) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = flick * 0.36 * lights;
        oval(g, neckX + 10 * Math.sin(angle), neckY - 10 * Math.cos(angle), 9, 10, c);
        g.globalAlpha = flick * 0.85 * lights;
        stroke(g, '#fff7dd', 1.8, d * 76, -12, d * 74, -7);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
      oval(g, px, py, 4.7, 4, '#d58b85');
      stroke(g, '#99596b', 1, px - 3, py - 1, px + 3, py);
    }
    for (let i = 0; i < 6; i++) box(g, -0.6, -23 + 5.5 * i, 1.2, 3, '#b4b4d285');
    label(g, 'HOTEL SARU', 0, 18, 6, '#a898bb');
    if (this.age < RALLY.RECOVER) this.splash(g);
    else if (!diving)
      oval(g, this.ballX, this.ballY, 2.35, 2.35, lights > 0.9 ? '#ffd19a' : '#b38b62');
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
