import { MonkeyLeagueHeat } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueHeat';
const unit = (x: number) => Math.max(0, Math.min(1, x));
import { BackgroundFrame } from '@/scenes/Background';
import { FallingParticles } from '@/scenes/effects/FallingParticles';
import { MotionLoop, lightLevel } from '@/scenes/composition/SceneAnimation';
import { SceneLighting, GlowSprite } from '@/scenes/effects/SceneLighting';
import {
  Plan,
  cableY,
  CABLE_MARGIN,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import { PISTE, PAL, NEON_GLOW } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueStyle';

const GONDOLAS = { COUNT: 5, PERIOD: 1 / 0.012 } as const; // copies, seconds per trip
const LIGHTS = { PYLONS: [0.2, 1], LAMP_GAIN: 0.25, GLOW_GAIN: 0.2, WINDOW_GAIN: 0.15 } as const;

export class MonkeyLeagueSlope {
  private readonly gondolas = new MotionLoop(GONDOLAS.PERIOD);
  constructor(
    private readonly lighting: SceneLighting,
    private readonly glows: Record<'pink' | 'cyan' | 'amber' | 'steam', GlowSprite>,
  ) {}
  advance(dt: number, heat: number) {
    this.gondolas.advance(dt, 1 + heat);
  }
  chase(g: CanvasRenderingContext2D, p: Plan, x: number, s: MonkeyLeagueHeat) {
    if (!s.build || !s.secondary) return;
    const time = s.time;
    g.save();
    g.translate(x, 0);
    for (let i = 0; i < 3; i++) {
      const u = (s.travel / PISTE.DESCENT + i / 3) % 1;
      p.lamps.forEach(([lx, ly], j) => {
        const a = s.build * s.secondary * unit(1 - Math.abs(u - j / p.lamps.length) * 6);
        if (a <= 0.01) return;
        this.lighting.stamp(g, this.glows.amber, lx, ly, 16, 0.55 * a, true);
        g.globalAlpha = a * 0.92;
        g.fillStyle = '#ffd38d';
        g.fillRect(lx - 3, ly - 1.6, 6, 2.4);
      });
    }
    for (let j = 0; j < 36; j++) {
      const lx = (j * p.planeWidth) / 35;
      const a = unit(1 - Math.abs(j - ((time * 0.32) % 1) * 44 + 4) / 4);
      g.globalAlpha = s.peak * s.secondary * (0.12 + 0.75 * a);
      g.fillStyle = '#81ebd7';
      g.fillRect(lx - 1.4, cableY(p, lx) - 0.8, 2.8, 1.8);
    }
    g.restore();
  }
  drawSky(
    { ctx, pulse }: BackgroundFrame,
    plan: Plan,
    sky: number,
    clock: number,
    beat: number,
  ): void {
    const { planeWidth: LW } = plan;

    for (const [x, y] of plan.lamps) {
      ctx.fillStyle = PAL.AMBER;
      ctx.globalAlpha = 0.7 + pulse * LIGHTS.LAMP_GAIN;
      ctx.fillRect(sky + x - 2, y - 1, 4, 1.6);
      this.lighting.stamp(
        ctx,
        this.glows.amber,
        sky + x,
        y,
        10,
        0.28 + pulse * LIGHTS.GLOW_GAIN,
        true,
      );
    }
    ctx.globalAlpha = 1;
    // Keep the skiers on the snow even when the camera leans on a fast return.
    for (let i = 0; i < 3; i++) {
      const u = (clock / PISTE.DESCENT + i / 3) % 1;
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
      const on = lightLevel(LIGHTS.PYLONS, beat, i);
      ctx.globalAlpha = on;
      ctx.fillStyle = '#ff4040';
      ctx.fillRect(sky + px - 1.5, cableY(plan, px) - 9, 3, 3);
      ctx.globalAlpha = 1;
      this.lighting.stamp(ctx, this.glows.pink, sky + px, cableY(plan, px) - 8, 10, 0.5 * on, true);
    }
    for (let i = 0; i < GONDOLAS.COUNT; i++) {
      const lx =
        -CABLE_MARGIN + this.gondolas.position(i / GONDOLAS.COUNT) * (LW + 2 * CABLE_MARGIN);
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
      this.lighting.stamp(
        ctx,
        glow,
        x,
        y + 17,
        18 * NEON_GLOW,
        0.35 + pulse * LIGHTS.WINDOW_GAIN,
        true,
      );
    }
  }

  drawForest(
    { ctx, time }: BackgroundFrame,
    plan: Plan,
    forest: number,
    lights: number,
    snowFar: FallingParticles,
  ): void {
    // The chalets' warm windows and the smoke from their chimneys
    for (const c of plan.chalets) {
      this.lighting.stamp(
        ctx,
        this.glows.amber,
        forest + c.x,
        c.base - c.h * 0.4,
        26,
        0.3 * lights,
        true,
      );
      for (let k = 0; k < 5; k++) {
        const p = (time * 0.12 + k / 5) % 1;
        const x = forest + c.chimneyX + Math.sin(time + k) * 3 + p * 14;
        this.lighting.stamp(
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
    snowFar.render(ctx, plan, forest, time);
    ctx.globalAlpha = 1;
  }
}
