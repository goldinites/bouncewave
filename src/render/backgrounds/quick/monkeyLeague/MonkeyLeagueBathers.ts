import { MonkeyLeagueHeat, smooth } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueHeat';
import { GlowSprite, SceneLighting } from '@/scenes/effects/SceneLighting';
import { MonkeyLeagueMatch, RAFT } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueMatch';
import { clamp, TWO_PI, mixHexColors } from '@/shared/math';
import { Plan, X, Mood } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import {
  PAL,
  MARGIN,
  NEON_GLOW,
  SIDES,
  SIGN_FONT,
} from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueStyle';
// A goal startles the bathers and wakes the sleeper; the win makes the young one dive
const STARTLE = { FADE: 1.2, WAKE: 3 } as const; // 1/s, s
const DIVE = { DOWN: 0.35, UP_FROM: 2.1, UP: 0.6, END: 3.2, SPLASH: 1.2 } as const; // s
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

  // A folded towel on the head, as every bather in a hot spring wears it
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

const Z_FONT = `700 10px ${SIGN_FONT}`;
export class MonkeyLeagueBathers {
  constructor(
    private readonly league: MonkeyLeagueMatch,
    private readonly lighting: SceneLighting,
    private readonly pink: GlowSprite,
  ) {}
  private readonly pose: Pose = {
    mood: 'calm',
    startle: 0,
    lookX: 0,
    lookY: 0,
    snow: 0,
    towel: false,
    seed: 0,
  };

  private startle = 0;
  private wake = 0;
  /** Seconds into the young one's dive, or -1 when it isn't diving. */
  private dive = -1;
  private face: { ctx: CanvasRenderingContext2D; gradient: CanvasGradient } | null = null;

  get diving() {
    return this.dive >= 0;
  }
  react(win: boolean) {
    this.league.drop();
    this.startle = 1;
    this.wake = STARTLE.WAKE;
    if (win) this.dive = 0;
  }
  advance(dt: number, speed: number) {
    this.league.advance(dt, this.diving, speed);
    this.age(dt);
  }
  resume(seconds: number) {
    const submerged = this.dive < 0 ? 0 : Math.min(seconds, DIVE.END - this.dive);
    this.league.advance(submerged, true);
    this.league.advance(seconds - submerged, false);

    this.age(seconds);
  }
  private age(dt: number) {
    this.startle = Math.max(0, this.startle - dt * STARTLE.FADE);
    this.wake = Math.max(0, this.wake - dt);
    if (this.dive >= 0) {
      this.dive += dt;
      if (this.dive > DIVE.END) this.dive = -1;
    }
  }
  releaseCache() {
    this.face = null;
  }
  /** The macaques in the spring: each its own way, all with their eyes on the ball. */
  draw(
    ctx: CanvasRenderingContext2D,
    plan: Plan,
    offset: number,
    time: number,
    pulse: number,
    neon: number,
    ballX: number,
    ballY: number,
    stage: MonkeyLeagueHeat,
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
      const mood: Mood =
        m.mood === 'sleep' && (this.wake > 0 || stage.heat >= 0.42) ? 'calm' : m.mood;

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
        let bx = mx + s * 1.05;
        let by = my - s * 0.35 + startle * s * 0.5;
        const t = (this.league.phase + 1.97) % 2;
        const jump =
          !this.diving && this.league.playing
            ? stage.drive * smooth(0, 0.26, t) * (1 - smooth(0.26, 0.65, t))
            : 0;
        ctx.save();
        if (jump > 0) {
          by += stage.drive * 3 * smooth(0, 0.08, t) * (1 - smooth(0.08, 0.15, t)) - jump * 13;
          bx += jump * 3;
          const ay = by + s * 0.33;
          ctx.save();
          ctx.globalAlpha *= smooth(0, 0.3, jump);
          ctx.fillStyle = PAL.FUR;
          ctx.beginPath();
          ctx.ellipse(bx, ay + 5, 8, 11, 0, 0, TWO_PI);
          ctx.fill();
          for (const side of SIDES)
            this.arm(
              ctx,
              s * 0.46,
              bx + side * 7,
              ay,
              bx + side * (10 + 6 * jump),
              ay + 6 - 22 * jump,
            );
          ctx.restore();
          ctx.translate(bx, by);
          ctx.rotate(0.2 * jump);
          ctx.translate(-bx, -by);
        }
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
        ctx.restore();
      }
      const phase = this.league.phase;
      const watch = !this.diving && this.league.playing && mood !== 'sleep' ? stage.drive : 0;
      const target = offset + MARGIN + W / 2 + this.league.ballX;
      let cx = mx,
        cy = my,
        lookX = ballX,
        lookY = ballY;
      ctx.save();
      if (m.player) {
        const d = m.diver ? 1 : -1;
        const { load, lean, hit } = this.league.pose(d, this.diving);
        const k = s / RAFT.SIZE;
        // Pivot the intact silhouette at the chest so the shoulders follow the stroke.
        const turn = d * (0.09 * load - 0.12 * lean);
        cx += k * d * (6 + load - 2 * lean);
        cy += k * (-5 + 2 * load - lean + hit);
        const pivot = cy + s * 0.81;
        ctx.translate(cx, pivot);
        ctx.rotate(turn);
        ctx.translate(-cx, -pivot);
        ctx.fillStyle = PAL.FUR_DARK;
        ctx.beginPath();
        ctx.ellipse(cx, pivot + s * 0.32, s * 1.52, s * 0.52, 0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = PAL.FUR;
        ctx.beginPath();
        ctx.ellipse(cx, pivot + s * 0.29, s * 1.31, s * 0.49, 0, 0, TWO_PI);
        ctx.fill();
        lookX = target;
        lookY = my - 8 - 12 * Math.sin(Math.PI * (phase % 1));
      } else if (watch) {
        lookX += watch * (target - lookX);
        lookY += watch * (H - 65 - lookY);
        cy -= watch * 3 * Math.sin(Math.PI * (phase % 1)) ** 2;
        ctx.translate(cx, cy);
        ctx.rotate(-0.13 * watch * Math.cos(Math.PI * phase));
        ctx.translate(-cx, -cy);
      }
      this.drawMacaque(
        ctx,
        face,
        cx,
        cy,
        s,
        mood,
        mood === 'sleep' ? 0 : startle * 0.6,
        m.snow,
        !!m.towel,
        m.seed,
        lookX,
        lookY,
      );
      ctx.restore();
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
      this.lighting.stamp(
        ctx,
        this.pink,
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
}
