import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createFigure } from '@/render/backgrounds/quick/cathedralRave/Figure';
import type { ShowPlan } from '@/render/backgrounds/quick/cathedralRave/Artwork';
export function createDance(
  brush: ReturnType<typeof createBrush>,
  figure: ReturnType<typeof createFigure>,
) {
  const {
    surface,
    pen,
    r,
    sin,
    halo,
    C,
    B,
    P,
    beam,
    alpha,
    X,
    F,
    TAU,
    pick,
    gesture,
    cos,
    local,
    circ,
    line,
    path,
    poly,
    block,
    label,
    mix,
    A,
    ink,
  } = brush;
  const { joint } = figure;

  // Fine wisps use the same local light as the broad cloud below them.
  function mist(col: string) {
    const sheet = surface(360, 144);
    pen.ctx = sheet.getContext('2d')!;
    for (let i = 0; i < 32; i++) {
      const x = r(62, 298),
        y = 73 + sin(x * 0.037) * 13 + r(-19, 19);
      halo(x, y, 62, 34, col, 0.15);
      for (let j = 0; j < 20; j++)
        halo(x + r(-47, 47), y + r(-24, 24), r(6, 23), r(3, 14), col, 0.057);
    }
    return sheet;
  }

  function washes(v: ShowPlan, t: number, b: number, q: number) {
    const { X, F, R } = v;
    for (const j of [-1, 1]) {
      const c = j < 0 ? C : B,
        x = X + j * R;
      const f = 0.5 + 0.5 * sin(t * 0.71 + j * 2);
      const lamp = X + j * (P ? 163 : 235);
      const top = F - (P ? 237 : 178);
      halo(lamp, top, 46, 57, c, q * (0.33 + 0.36 * b));
      beam(lamp, top, X - j * 119, F + 96, c, 57, q * (0.33 + 0.13 * b));
      beam(lamp, top, X - j * (60 + f * 145), F + 105, c, 28, q * 0.23);
      halo(x, F + 14, 166, 69, c, q * (0.24 + 0.12 * b));
      halo(x, F + 67, 88, 26, c, q * 0.24);
      for (let i = 0; i < 2 - pen.detail; i++) {
        const u = x - 190 + 47 * sin(t * 0.39 + i * 5 + j);
        alpha(q * (0.39 + 0.08 * f + b * 0.11), () =>
          pen.ctx.drawImage(
            v.fog[j < 0 ? 0 : 1],
            u,
            F - 111 + i * 31 + 13 * sin(i + j + t * 0.55),
            367,
            139 - i * 45,
          ),
        );
      }
    }
  }

  function clubGuests() {
    const guests = [];
    // Small groups have their own spacing and leave a continuous path to the organ.
    const rows = P
      ? [
          [-66, 36, 4, 16],
          [68, 37, 4, 16],
          [-103, 68, 4, 19],
          [91, 69, 3, 18],
          [-38, 60, 2, 17],
        ]
      : [
          [-63, 37, 5, 15],
          [87, 40, 4, 16],
          [-154, 64, 5, 18],
          [139, 66, 4, 16],
          [-81, 74, 3, 21],
          [59, 63, 2, 17],
          [-119, 98, 3, 20],
        ];
    for (const [center, z, n, spacing] of rows) {
      const side = Math.sign(center);
      for (let i = 0; i < n; i++) {
        const x = X + center + (i - (n - 1) * 0.5) * spacing + r(-1.6, 1.6);
        const y = F + z + (i % 2 ? 4 : -4) + r(-3, 3);
        const s = 0.61 + z * 0.0092;
        guests.push({
          x,
          y,
          s: s * r(0.76, 0.94),
          phase: r(0, TAU),
          style: Math.floor(r(0, 10)),
          coat:
            z < 50
              ? pick(['#302441', '#292643', '#29223f'])
              : pick(['#181934', '#211831', '#19203c']),
          rim: pick([side < 0 ? C : B, side < 0 ? '#ed715f' : '#6491d8', '#a85a8f']),
        });
      }
    }
    return guests.sort((a, b) => a.y - b.y);
  }

  // Fixed feet and individual reaction times keep the crowd on the same downbeat.
  function clubDancing(
    guests: ReturnType<typeof clubGuests>,
    t: number,
    win: number,
    heat: number,
  ) {
    for (const { x, y, s, phase, style, coat, rim } of guests) {
      if (style < pen.detail * 2) continue;
      const clock = t * TAU * (style % 2 ? 1.04 : 0.52);
      const lean = sin(clock + phase) * (style % 3 === 0 ? 0.24 : 0.14);
      const sway = sin(clock + phase - 0.65);
      const delay = 0.07 + 0.28 * (phase / TAU);
      const cheer = win > 0 ? gesture(t - pen.victory, delay, 2.4 - delay, 0.38) : 0;
      const lift = (0.6 - 0.6 * cos(clock * 2 + phase)) * (1 + cheer + 0.38 * heat);
      local(
        x,
        y,
        () => {
          const hip = 2.2 * sway;
          circ('#090a216e', 0, 0, 9, 2.1);
          line('#0f112c66', 4, 0, 0, (x - X) * 0.045, 9);
          for (const j of [-1, 1]) {
            const knee = j * (3.3 + lift * 0.36) + hip * 0.6;
            line(coat, 3.55, hip, -13 - lift, knee, -6, j * 4, 0);
            line(rim + '67', 0.66, hip - j, -11, knee - 1.4, -7);
          }
          local(
            hip,
            -13 - lift,
            () => {
              circ(coat, 0, -16, 4.2, 4.6);
              if (style === 3 || style === 5) circ(coat, -3, -20, 2.4);
              if (style === 7 || style === 0)
                line(coat, 3.5, -3, -17, -5 - lean * 6, -9, -9 - lean * 9, -7);
              if (style === 8 || style === 2) {
                for (let j = 0; j < 6; j++)
                  circ(coat, 3 * cos((TAU * j) / 6), -18 + 2.3 * sin((TAU * j) / 6), 2);
                path('#824460', 'M-4 -18 Q-3 -23 2 -20 L4 -18 L0 -19 L-2 -18Z');
              }
              if (style === 9) path(coat, 'M-4 -15 L-5 -23 L-2 -20 L1 -24 L2 -20 L5 -21 L4 -16Z');
              line(rim, 1, -3, -18, 0, -20, 2, -19);
              poly(coat, -6, -9, -3, -13, 3, -13, 6, -10, 4, 2, -5, 2);
              if (style === 0 || style === 5) {
                path(coat, 'M-4 -9 L-7 6 L7 6 L4 -10Z');
                line(rim, 0.8, -6, 5, 6, 5);
                line('#774469', 1.8, -3, -12, 4, 0);
              } else if (style === 2 || style === 6) {
                path('#362041', 'M-6 -10 L-3 -14 L4 -13 L6 -9 L3 -5 L-5 -6Z');
                line(rim, 0.9, -4, -10, 0, -8, 4, -10);
                line('#a66470', 1.4, -3, -2, 3, -2);
              } else if (style === 7 || style === 9) {
                line('#463355', 2.4, -5, -12, 5, -12);
                line(rim, 1.2, -4, -4, 4, -10);
              } else if (style !== 1) {
                circ('#815460', -3, -16, 1.75);
                line(rim + 'a6', 0.72, -4, -16, -2, -15, -1, -13);
                line('#493b5e', 2, 0, -11, 0, 0);
                for (let i = 0; i < 4; i++) block(rim + 'bb', -1, -10 + 2.6 * i, 2, 0.8);
              }
              if (style % 2 === 0) line('#8e4466', 1, -4, -2, 4, -3);
              if (style === 1 || style === 3) label('BW', 0, -6, 3.7, rim);
              for (const j of [-1, 1]) {
                const wave = gesture(heat, delay, 1.8, 0.52);
                const raise =
                  (style + j + 2) % 4 === 0 || style === 4
                    ? 1
                    : Math.max(
                        cheer,
                        wave * (j === 1 ? 0.86 : 0.36) * (0.66 + 0.34 * sin(clock * 0.5 + phase)),
                      );
                const u = j * mix(style === 2 ? 12 : 5, 8 + 3 * sin(clock + phase + j), raise);
                const v = mix(
                  (style === 6 ? -16 : style === 2 ? -9 : -2) + 2 * cos(clock + j + phase),
                  -23 - 4 * sin(phase + clock * 0.5 + j),
                  raise,
                );
                const elbowY = -5 - 12 * raise + 1.8 * sin(clock + phase * 2 + j);
                const elbowX = j * (8.1 + 1.4 * cos(clock * 0.5 + phase));
                if (style % 3 === 1 && j === (style % 2 ? -1 : 1)) {
                  joint(j * 4, -9, elbowX, elbowY, rim, 3.2);
                  joint(elbowX, elbowY, u, v, rim, 2.6);
                } else line(coat, 3.2, j * 4, -9, elbowX, elbowY, u, v);
                line(rim, 0.8, j * 5, -11, elbowX + j, elbowY);
                if (raise > 0.01)
                  alpha(raise, () => {
                    line(A, 1.3, u - 1.6, v + 2, u + 1.6, v + 2);
                    line(ink, 1, u, v, u + j, v - 3);
                  });
              }
            },
            1,
            1,
            lean,
          );
        },
        s * (0.8 + 0.12 * (style % 4)),
        s,
      );
    }
  }
  return { mist, clubGuests, washes, clubDancing };
}
