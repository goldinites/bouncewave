import { CachedPlane, newCanvas } from '@/scenes/SceneLayers';
import { seededRandom } from '@/shared/random';
import { Plan } from '@/render/backgrounds/quick/onsen/OnsenPlan';
import { skyline } from '@/render/backgrounds/quick/onsen/OnsenMountains';
import { OnsenHeat, smooth } from '@/render/backgrounds/quick/onsen/OnsenHeat';
type Brush = CanvasRenderingContext2D;
const { sin, cos, PI: pi } = Math;
// Spread thousands of blended strokes over the lead-in to the first long rally.
const AURORA = { BANDS: 2, STROKES_PER_FRAME: 48 } as const;
function* aurora(p: Plan, band: number, canvas: HTMLCanvasElement) {
  const w = p.planeWidth + 160,
    g = canvas.getContext('2d'),
    rand = seededRandom(141 + band);
  if (!g) return;
  const sc = p.isPortrait ? 1.38 : 1;
  const ink = g.createLinearGradient(0, -110, 0, 10);
  const palette = band
    ? ['#de76ff00', '#bf6fff39', '#8570ff87', '#86baffce', '#bebfff00']
    : ['#a563ff00', '#7264ff47', '#17c5c58a', '#62ffbcf2', '#32e6bc00'];
  [0, 0.38, 0.76, 0.915, 1].forEach((stop, i) => ink.addColorStop(stop, palette[i]));
  g.fillStyle = ink;
  g.globalCompositeOperation = 'screen';
  let strokes = 0;
  for (let i = -190; i < w * 2 + 190; i++) {
    const t = i * 0.5,
      u = t / w,
      a = u * 9 + band * 2.85,
      f = a * 2.18 + 1.25 * sin(a * 1.33) + 0.45 * cos(a * 3.1);
    const x = t + (28 + 11 * cos(a)) * sin(f) + 6 * sin(f * 2.4);
    const y = sc * (58 + 22 * sin(a) + 14 * cos(f) + 6 * sin(f * 2.4) + 9 * cos(5 * u) + band * 15);
    const length =
      sc * (0.7 + 0.26 * sin(f + 0.6) + 0.14 * sin(f * 3) + 0.09 * sin(f * 9) + rand() * 0.16);
    g.globalAlpha =
      (0.33 + 0.095 * cos(f) + 0.08 * sin(f * 4) + 0.04 * sin(f * 18)) * (0.48 + 0.52 * rand());
    g.setTransform(1, 0, 0.24 + 0.11 * sin(a), length, x, y);
    g.fillRect(0, -110, 1.35, 120);
    if (++strokes % AURORA.STROKES_PER_FRAME === 0) yield;
  }
}
function puff() {
  const canvas = newCanvas(96, 96),
    g = canvas?.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, '#e1faff');
  grad.addColorStop(0.42, '#c7e9ff88');
  grad.addColorStop(1, '#adcaff00');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  return canvas;
}

export class OnsenWeather {
  readonly vapourCount = 88;
  private path?: Path2D;
  private cold?: HTMLCanvasElement;
  private cloud?: HTMLCanvasElement | null;
  private readonly curtains: (HTMLCanvasElement | null)[] = [];
  private painting?: Generator<void>;
  prepare(p: Plan, finish = false) {
    if (typeof Path2D === 'undefined' || !Path2D.prototype.moveTo) return;
    // A direct entry at peak heat still needs the complete image on its first frame.
    while (this.painting || this.curtains.length < AURORA.BANDS) {
      if (!this.painting) {
        const band = this.curtains.length;
        const canvas = newCanvas(p.planeWidth + 160, 240);
        this.curtains.push(canvas);
        if (!canvas) continue;
        this.painting = aurora(p, band, canvas);
      }
      if (this.painting.next().done) this.painting = undefined;
      if (!finish) break;
    }
  }
  get cacheBytes() {
    let bytes = this.cloud ? this.cloud.width * this.cloud.height * 4 : 0;
    for (const c of this.curtains) if (c) bytes += c.width * c.height * 4;
    if (this.cold) bytes += this.cold.width * this.cold.height * 4;
    return bytes;
  }
  release() {
    this.painting = undefined;
    this.path = undefined;
    if (this.cold) this.cold.width = this.cold.height = 0;
    this.cold = undefined;
    if (this.cloud) this.cloud.width = this.cloud.height = 0;
    this.cloud = null;
    for (const c of this.curtains) if (c) c.width = c.height = 0;
    this.curtains.length = 0;
  }
  // Bake the colour blend against the opaque sky once. At runtime only opacity changes.
  private winter(p: Plan, source: CachedPlane) {
    const { canvas, scale } = source;
    const cold = newCanvas(canvas.width, canvas.height);
    const ctx = cold?.getContext('2d');
    if (!cold || !ctx) return;
    ctx.drawImage(canvas, 0, 0);
    ctx.scale(scale, scale);
    const haze = ctx.createLinearGradient(0, 0, 0, p.forestBase);
    haze.addColorStop(0, '#001f49');
    haze.addColorStop(0.5, '#005575');
    haze.addColorStop(1, '#05356000');
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = 0.83;
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, p.planeWidth, p.forestBase);
    return cold;
  }
  night(g: Brush, p: Plan, x: number, s: OnsenHeat, source: CachedPlane | null | undefined) {
    this.prepare(p, s.peak > 0);
    if (!s.build || typeof Path2D === 'undefined' || !Path2D.prototype.moveTo) return;
    const path = (this.path ??= skyline(p)),
      time = s.time * 0.5;
    const w = p.planeWidth;
    g.save();
    const scale = source?.scale ?? 1;
    g.translate(Math.round(x * scale) / scale, 0);
    if (source) {
      const cold = (this.cold ??= this.winter(p, source));
      g.globalAlpha = s.build;
      if (cold) g.drawImage(cold, 0, 0, w, source.height);
    }
    g.clip(path);
    g.globalAlpha = s.build * 0.42;
    g.fillStyle = '#061943';
    g.fillRect(0, 0, w, p.horizon + 80);
    if (s.peak > 0) {
      const [first, second] = this.curtains;
      if (first && second) {
        g.globalCompositeOperation = 'screen';
        if (s.secondary > 0) {
          g.globalAlpha = s.peak * 0.32 * s.secondary;
          g.drawImage(second, -80 + 30 * cos(time * 0.18), -10 + 4 * sin(time * 0.27));
        }
        g.globalAlpha = s.peak * 0.47;
        g.drawImage(first, -80 + 45 * sin(time * 0.22), 3 * cos(time * 0.43));
      }
    }
    g.restore();
  }
  // A low, broken layer evaporates over the water. Higher patches spread and dissolve.
  private vapour(g: Brush, p: Plan, s: OnsenHeat) {
    const cloud = (this.cloud ??= puff());
    if (!cloud) return;
    const time = s.time;
    const margin = (p.planeWidth - p.width) / 2;
    g.save();
    g.translate(margin, 0);
    for (let i = 0; i < this.vapourCount; i++) {
      // Keep pairs on both banks, and retain each puff's phase when it returns.
      const weight = i % 4 >= 2 ? s.fine : i % 8 >= 4 ? s.secondary : 1;
      if (!weight) continue;
      const seed = i * 17.19,
        near = i >= 58;
      const u = (s.vapour * (0.59 + 0.17 * cos(seed)) + i * 0.618) % 1;
      const side = i % 2 ? 1 : -1;
      const shore = near ? 0.12 : 0.35;
      const offset = (0.5 + 0.5 * sin(seed)) * shore * p.width;
      const x =
        (side < 0 ? offset : p.width - offset) - s.gust * u * 34 + 8 * sin(time * 0.8 + seed);
      const surface = near ? p.height * 0.845 : p.bank + 31;
      const height = (near ? 17 : 28) + (near ? 27 : 51) * s.drive;
      const y = surface + 8 * sin(seed * 2) - u * height * (0.73 + 0.26 * cos(seed * 3));
      const rx = (near ? 34 : 49) * (1 + 0.52 * u + 0.28 * sin(seed * 4));
      const ry = (near ? 7 : 10) + u * (near ? 10 : 17);
      g.globalAlpha =
        weight *
        (0.048 + 0.08 * s.build + 0.04 * s.peak) *
        smooth(0, 0.14, u) *
        (1 - smooth(0.25, 1 - 0.18 * s.drive, u));
      g.drawImage(cloud, x - rx, y - ry, rx * 2, ry * 2);
    }
    g.restore();
  }
  pool(g: Brush, p: Plan, b: number, s: OnsenHeat) {
    g.save();
    g.translate(b, 0);
    this.vapour(g, p, s);
    for (let i = 0; i < 2; i++) {
      const x = i ? p.spout.x - 15 : p.door.x + 15,
        y = p.bank + (i ? 18 : 23);
      for (let j = 0; j < 19; j++) {
        const u = j / 19,
          dx = sin(s.water * 2.5 + j * 7) * (3 + 6 * s.drive);
        g.globalAlpha = s.build * (1 - u) * 0.36;
        g.fillStyle = j % 3 ? '#7debdc' : '#eda976';
        g.fillRect(x + dx - 10 - u * 12, y + u * 85, 20 + u * 20, 1.5);
      }
      for (let k = 0; k < 2; k++) {
        const u = (s.water * 0.43 + k * 0.5) % 1;
        g.globalAlpha = s.drive * 0.46 * sin(u * pi);
        g.lineWidth = 1.1;
        g.strokeStyle = '#84ddcf';
        g.beginPath();
        g.ellipse(x, y, 5 + u * 58, 1 + u * 8, 0, 0, 2 * pi);
        g.stroke();
      }
    }
    g.restore();
  }
}
