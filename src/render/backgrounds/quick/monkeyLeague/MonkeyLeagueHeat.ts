import { clamp } from '@/shared/math';
export function smooth(a: number, b: number, n: number) {
  const u = clamp((n - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
// Integrate rates so changes in rally intensity never rewind a moving object.
export class MonkeyLeagueHeat {
  // Preserve the main silhouettes and fade secondary work in two independent groups.
  fine = 1;
  secondary = 1;
  setDetail(reduction: number) {
    this.fine = 1 - smooth(0, 1, reduction);
    this.secondary = 1 - smooth(1, 2, reduction);
  }
  heat = 0;
  build = 0;
  drive = 0;
  peak = 0;
  time = 0;
  travel = 0;
  water = 0;
  sign = 0;
  indoor = 0;
  gust = 0;
  vapour = 0;
  sample(heat: number, reduced: boolean) {
    this.heat = heat;
    this.build = smooth(0.03, 0.89, heat);
    this.drive = reduced ? 0 : smooth(0, 0.84, heat);
    this.peak = smooth(0.7, 1, heat);
    this.gust =
      this.drive * (0.7 + 0.23 * Math.sin(this.time * 2.15) + 0.07 * Math.sin(this.time * 4));
  }
  advance(dt: number) {
    this.time += dt;
    this.vapour += dt * (0.19 + 0.26 * this.drive);
    this.indoor += dt * (0.85 + 0.53 * this.drive);
    this.travel += dt * (1 + 0.64 * this.drive);
    this.water += dt * (1 + 0.72 * this.drive);
    this.sign += dt * (1 + 0.48 * this.drive + 0.35 * this.peak);
  }
}
