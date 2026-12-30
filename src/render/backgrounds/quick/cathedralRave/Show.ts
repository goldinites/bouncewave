import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createDance } from '@/render/backgrounds/quick/cathedralRave/Dance';
import { createBar } from '@/render/backgrounds/quick/cathedralRave/Bar';
import type { ShowPlan } from '@/render/backgrounds/quick/cathedralRave/Artwork';
export function createShow(
  brush: ReturnType<typeof createBrush>,
  dance: ReturnType<typeof createDance>,
  bar: ReturnType<typeof createBar>,
) {
  const {
    surface,
    pen,
    block,
    vert,
    r,
    halo,
    TAU,
    abs,
    pick,
    line,
    local,
    poly,
    ink,
    circ,
    label,
    livePlay,
    mix,
    grad,
    B,
    A,
    cos,
    sin,
    C,
    monitors,
    plate,
    alpha,
    path,
    lights,
    X,
    F,
    wallArch,
    rosette,
    PI,
    roseSite,
    illuminate,
    beam,
    P,
    w,
    h,
    person,
  } = brush;
  const { washes, clubDancing } = dance;
  const { stairFriends } = bar;

  // The glass tubes receive the same broadcast, including the deciding rally.
  const finalists = ['RIN', 'VOLT'];

  function arenaFeed() {
    const backdrop = surface(324, 200);
    pen.ctx = backdrop.getContext('2d')!;
    block(vert(0, 200, '#121831', '#442167', '#d25a7e', '#272051', '#141434'), 0, 0, 324, 200);
    for (let i = 0; i < 110; i++) block('#e2e8ffab', r(0, 324), r(22, 99), r(1, 2.4), 1.2);
    halo(162, 94, 105, 73, '#ff8154', 0.63);
    pen.ctx.save();
    pen.ctx.beginPath();
    pen.ctx.arc(162, 90, 42, 0, TAU);
    pen.ctx.clip();
    for (let i = 0; i < 14; i++)
      block(vert(48, 130, '#ffe080', '#ff3865'), 114, 48 + 6 * i, 100, 6 - i * 0.31);
    pen.ctx.restore();
    for (let j = 0; j < 2; j++)
      for (let x = 0; x < 324;) {
        const y = 115 - r(10, 58) * (abs(x - 162) / 155 + 0.1) + j * 10,
          u = r(6, 19);
        block(j ? '#181634' : '#512857', x, y, u, 134 - y);
        for (let k = 0; k < 6; k++)
          block(pick(['#ff9863', '#6dabe4', '#ee4a94']), x + 1, y + k * 6, u * 0.51, 2);
        x += u + 2;
      }
    block(vert(123, 181, '#392767', '#160d30'), 0, 122, 324, 59);
    for (let j = -10; j <= 10; j++) line('#ca55bf', 1.1, 162 + j * 5, 122, 162 + j * 39, 185);
    for (let j = 0; j < 6; j++) line('#a75be4', 1, 0, 124 + j * j * 2, 324, 124 + j * j * 2);
    for (const side of [-1, 1])
      local(
        side < 0 ? 0 : 324,
        0,
        () => {
          const col = side < 0 ? '#29edff' : '#ff3488';
          for (let i = 0; i < 5; i++) {
            const y = 108 + i * 12;
            poly(ink, 0, y, 93 - 10 * i, y + 15, 93 - 10 * i, y + 29, 0, y + 21);
            for (let n = 0; n < 21 - i * 3; n++) {
              const u = n * 4,
                v = y + u * 0.16;
              circ(pick([col, '#9985cc', '#332550']), u, v, 1.9);
            }
            line(col, 1.6, 0, y + 6, 91 - i * 10, y + 21);
          }
        },
        -side,
        1,
      );
    block('#0d1026', 0, 0, 324, 30);
    block('#0d1026', 0, 175, 324, 25);
    label('BW   /   FINAL', 204, 193, 16, '#ffcf97');
    block('#ce2753', 10, 178, 57, 19);
    label('LIVE', 39, 193, 16, '#fff6ed');
    for (let i = 0; i < 2; i++) {
      const c = i ? '#ff3e86' : '#2cf2ff';
      label(finalists[i], i ? 266 : 57, 22, 20, c);
      line(c, 3, 0, 30 + i * 144, 324, 30 + i * 144);
    }
    for (let i = 0; i < 12; i++) block('#ffe4d986', 161, 37 + i * 11, 2, 6);
    return { backdrop, frame: surface(324, 200) };
  }

  function drawFeed(feed: ReturnType<typeof arenaFeed>, t: number) {
    const scene = pen.ctx;
    pen.ctx = feed.frame.getContext('2d')!;
    pen.ctx.drawImage(feed.backdrop, 0, 0);
    const { round, age, hit, f, goal } = livePlay(t);
    const lostRight = round === 1;
    const scores = [
      [5, 5],
      [5, 6],
      [6, 6],
      [6, 7],
    ][round + (goal ? 1 : 0)];
    const heights = [
      [109, 58, 136, 86, 127, 99, 48],
      [58, 136, 86, 127, 99, 48, 138],
      [136, 86, 127, 99, 48, 138, 63],
    ][round];
    const bounce = (u: number) => heights[Math.max(0, u)];
    const direction = (hit % 2 === 0 ? 1 : -1) * (lostRight ? -1 : 1);
    const x = 162 + direction * (f - 0.5) * 234;
    // Reflect the target across the rail to keep the speed constant through the bounce.
    const rail = hit === 1 ? 36 : hit === 3 ? 150 : 0;
    const target = rail ? 2 * rail - bounce(hit + 1) : bounce(hit + 1);
    const raw = mix(bounce(hit), target, f);
    const reflected = rail && (raw - rail) * (bounce(hit) - rail) < 0;
    const y = reflected ? 2 * rail - raw : raw;
    for (const side of [-1, 1]) {
      const c = side < 0 ? '#2bfaff' : '#ff4380',
        px = 162 + side * 124;
      const returning = side === direction;
      const anticipation = Math.min(1, f * 1.25);
      const offset = returning
        ? mix(
            bounce(hit - 1),
            bounce(hit + 1),
            anticipation * anticipation * (3 - 2 * anticipation),
          )
        : bounce(hit);
      const py = returning && hit === 5 ? bounce(hit - 1) : offset;
      label(
        String(scores[side === 1 ? 1 : 0]).padStart(2, '0'),
        162 + side * 27,
        23,
        24,
        c,
        'center',
        'monospace',
      );
      halo(px, py, 36, 53, c, 0.75);
      block(c, px - 6, py - 22, 12, 44);
      block('#fff7e2', px - 2, py - 20, 4, 40);
      for (let j = 0; j < 6; j++) block(j < hit + 2 ? c : '#30194f', px - 40 + j * 14, 163, 11, 5);
    }
    if (!goal) {
      const angle = Math.atan2((reflected ? -1 : 1) * (target - bounce(hit)), direction * 234);
      local(
        x,
        y,
        () => {
          poly(grad(-82, 0, 0, 0, '#ffd13c00', '#ffcf4f'), -82, 0, 0, -7, 0, 7);
          halo(0, 0, 32, 28, '#ffbee8', 0.72);
          circ('#fffaad', 0, 0, 9);
          circ('#fff', 0, 0, 7);
        },
        1,
        1,
        angle,
      );
      if (f < 0.34)
        for (let i = 0; i < 10; i++) {
          const u = 162 - direction * 117,
            v = bounce(hit);
          line(
            i % 2 ? B : A,
            2,
            u,
            v,
            u + direction * (12 + f * 97) * cos(i * 0.3 - 1.4),
            v + 45 * sin(i * 0.3 - 1.4),
          );
        }
    } else {
      const col = lostRight ? B : C;
      block('#0b0d27db', 0, 69, 324, 61);
      label(finalists[lostRight ? 0 : 1] + (round === 2 ? ' WINS' : ' +1'), 162, 113, 36, col);
      for (let i = 0; i < 46; i++)
        block(i % 2 ? col : A, (i * 53) % 320, 34 + ((i * 73 + age * 90) % 130), 4, 7);
    }
    for (let j = 0; j < 200; j += 5) block('#07051432', 0, j, 324, 1);
    pen.ctx = scene;
  }

  function broadcast(feed: ReturnType<typeof arenaFeed>, t: number, q: number) {
    drawFeed(feed, t);
    for (const [x, y, s, tilt] of monitors())
      local(
        x,
        y,
        () => {
          plate('#071326', -46, -25, 81, 50, 5);
          pen.ctx.save();
          pen.ctx.clip();
          alpha(pen.mode ? 0.46 : 0.8, () => {
            pen.ctx.imageSmoothingQuality = 'high';
            pen.ctx.drawImage(feed.frame, -46, -25, 81, 50);
          });
          poly('#ffedee1a', -46, -25, -22, -25, -35, 25, -46, 25);
          pen.ctx.restore();
          halo(-11, 2, 65, 41, '#da648d', 0.11 * q);
        },
        s,
        s,
        tilt,
      );
  }

  function organFront() {
    const layer = surface(296, 200);
    pen.ctx = layer.getContext('2d')!;
    pen.ctx.lineCap = 'round';
    pen.ctx.lineJoin = 'round';
    pen.ctx.scale(2, 2);
    local(74, 98, () => {
      for (const j of [-1, 1])
        local(
          0,
          0,
          () => {
            path(ink, 'M8 0 L9 -45 Q22 -43 34 -81 L47 -89 L49 -55 L65 -69 L66 0Z');
            for (let i = 0; i < 13; i++) {
              const u = 11 + i * 4;
              let l = 41 + 37 * Math.pow(i / 9, 2);
              if (i >= 10) l = 50 + 6 * (i - 10);
              block(
                grad(u, 0, u + 4, 0, '#392139', '#be7043', '#ffdc8c', '#995148', '#412437'),
                u,
                -l,
                3.8,
                l,
              );
              block('#341938', u, -l + 2, 3.5, 3);
              line('#ffe09a', 0.9, u, -l, u + 3, -l);
              lights.push([X + j * (u + 1.9) - 1.2, F, 4, l, j < 0 ? 12 - i : 13 + i]);
            }
            const rim = 'M11 -44 Q29 -52 43 -85 L47 -83 L47 -56 L61 -69';
            path('#87364b', rim, 4);
            path('#ffcf89', rim, 1.3);
            for (const [x, y] of [
              [45, -85],
              [63, -68],
            ]) {
              poly('#412039', x - 2, 0, x - 2, y, x, y - 10, x + 2, y, x + 2, 0);
              line('#eaa061', 1, x, y - 7, x, 0);
              poly('#ffdf9a', x, y - 9, x + 2, y - 5, x, y - 1, x - 2, y - 5);
            }
            block(vert(-19, 0, '#2d173200', '#4a2638', '#1f182f'), 11, -19, 53, 19);
            for (let i = 0; i < 2; i++) line('#f8b470', 0.8, 12, -14 + i * 11, 64, -14 + i * 11);
            for (let i = 0; i < 6; i++) {
              const u = 16 + i * 8;
              line('#aa6552', 0.9, u, -4, u, -10, u + 3, -13, u + 6, -10, u + 6, -4);
            }
          },
          j,
          1,
        );
      wallArch(0, -65, 13, 66, '#29132a');
      path('#ffb467', 'M-14 -14 V-42 Q-14 -55 0 -66 Q14 -55 14 -42 V-14', 1.2);
      circ('#ffcf86', 0, -44, 11.8, 11.8, 1.1);
      rosette(0, -44, 11, 8);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 18; j++) {
          block(
            j % 7 === 1 || j % 7 === 4 ? '#201028' : '#f3c18c',
            j * 1.5 - 13,
            -26 + i * 4,
            1.25,
            2.6,
          );
        }
      block(ink, -17, -13, 34, 11);
      for (let j = -3; j <= 3; j++) circ('#a77457', j * 3.5, -8, 1);
    });
    return layer;
  }

  const petalColors = ['#ffc66d', '#ff8095', '#71e6db', '#91baff'];

  // Combine the petal rhythm with travelling accents and faster high notes.
  function pipeLevel(t: number, b: number, sector: number, i: number) {
    const distance = abs(i - 12.5) / 12.5;
    const sweep = (0.5 + 0.5 * cos(TAU * (t * 0.52 - distance * 0.85))) ** 4;
    const note = 0.5 + 0.5 * sin(TAU * t * 1.04 + i * 0.53);
    return Math.min(
      1,
      0.12 +
        0.36 * pipePulse(t, b, sector) +
        0.39 * sweep +
        0.16 * note +
        0.28 * b * (1 - distance),
    );
  }

  function pipeLight(v: ShowPlan, t: number, b: number, q: number, win: number) {
    pen.ctx.drawImage(v.consoleLayer, v.X - 74, v.F - 98, 148, 100);
    for (const [x, y, , length, i] of v.lights) {
      if (y !== v.F) continue;
      const sector = 10 + Math.floor((i * 8) / 26);
      const color = petalColors[sector % 4];
      const wave = win * Math.max(0, 1 - abs(abs(i - 12.5) - (1 - win) * 28) / 4);
      const level = Math.min(
        1,
        pipeLevel(t, b, sector, i) * 0.68 +
          (pen.spectrum?.getBarLevel(i, 26, t) ?? 0) * 0.32 +
          wave,
      );
      // A continuous reflection follows the curvature of each brass pipe.
      const foot = y - 5;
      const top = foot - (length - 12) * level;
      const glow = vert(top - 6, foot, color + '00', color, color + '99', '#ffa35644');
      alpha(q * (0.62 + 0.36 * level), () => {
        block(glow, x - 0.35, top - 6, 3, foot - top + 6);
        line(
          vert(top - 4, foot, '#fff0c800', '#ffe7ad', color + '66'),
          0.85,
          x + 1.4,
          top - 4,
          x + 1.4,
          foot,
        );
        line(
          vert(y + 13, y + 31, color + '00', color + '69', color + '00'),
          1.8,
          x,
          y + 13,
          x + 4 + sin(t * 2 + i * 0.25),
          y + 31,
        );
      });
      halo(x + 1, top, 5, 12, color, q * (0.2 + level * 0.52));
      if (level > 0.72) halo(x + 1, y - length, 6, 14, color, (level - 0.72) * q * 2);
    }
    local(v.X, v.F - 44, () => {
      for (let i = 0; i < 8; i++) {
        const power = pipePulse(t, b, 10 + i);
        const color = petalColors[(10 + i) % 4];
        local(
          0,
          0,
          () => {
            alpha(q * (0.18 + 0.75 * power), () => {
              path(color, 'M0 -2 Q-4 -5 0 -9 Q4 -5 0 -2Z');
            });
          },
          1,
          1,
          (i * PI) / 4,
        );
      }
      halo(0, 0, 20, 20, A, q * (0.13 + b * 0.39));
    });
  }

  // Couple each bank of pipes to one surviving petal.
  function pipePulse(t: number, b: number, index: number) {
    return 0.16 + 0.25 * b + 0.69 * (0.5 + 0.5 * cos(TAU * t * 1.04 - (index * PI) / 4)) ** 2;
  }

  function organGlow(v: ShowPlan, t: number, b: number, q: number) {
    const [x, y, scale] = roseSite();
    const energy = 0.84 + 0.12 * sin(t * 3) + b * 0.25;
    illuminate(() => {
      halo(v.X, v.F - 58, 145, 110, '#fa8947', 0.52 * q * energy);
      halo(v.X, v.F - 44, 19, 21, '#ffd680', q * (0.42 + 0.4 * b));
      local(
        x,
        y,
        () => {
          for (const j of [10, 11, 12, 13, 14, 15, 16, 17]) {
            const angle = (j * TAU) / 16,
              c = petalColors[j % 4];
            const power = pipePulse(t, b, j);
            local(
              0,
              0,
              () => {
                halo(0, -47, 15, 33, c, 0.61 * q * power);
                alpha(q * power, () => line(c, 2, 0, -29, 0, -66));
              },
              1,
              1,
              angle,
            );
            if (j % 2 === 0)
              beam(
                sin(angle) * 54,
                -cos(angle) * 54,
                94 + (j - 13) * 41,
                (v.F - y + 70) / scale,
                c,
                32,
                0.18 * power * q,
              );
          }
        },
        scale,
      );
      if (pen.detail < 1.5)
        for (const [u, z, d, s] of v.motes) {
          const py = (z + t * s) % 240,
            px = x + u + py * 0.43 + sin(t * 0.72 + s) * 5;
          if (py + y < v.F)
            alpha(q * 0.74 * sin((py * PI) / 240), () => circ(d > 1 ? A : B, px, py + y, d * 0.79));
        }
    });
  }

  function roseProjection() {
    const sheet = surface(800, 440);
    const old = pen.ctx;
    pen.ctx = sheet.getContext('2d')!;
    pen.ctx.translate(400, 399);
    pen.ctx.scale(2, 2);
    pen.ctx.lineJoin = 'round';
    halo(0, 0, 190, 192, '#229cba', 0.48);
    for (const r of [78, 84, 133, 138, 150, 156]) {
      circ(r === 150 ? '#ffcd9399' : '#76ece791', 0, 0, r, r, r === 150 ? 1.35 : 0.9);
    }
    for (let i = -6; i <= 6; i++) {
      const color = i % 2 ? '#77f8de' : '#7fb5ff';
      local(
        0,
        0,
        () => {
          path(
            vert(-150, -37, color + '08', color + '95', color + '00'),
            'M0 -149 Q-28 -132 -13 -100 L0 -42 L13 -100 Q28 -132 0 -149Z',
          );
          path(
            vert(-150, -36, '#ffe7baaf', color + 'c5', color + '18'),
            'M0 -149 Q-28 -132 -13 -100 L0 -42 L13 -100 Q28 -132 0 -149Z',
            1.25,
          );
          path('#122451a6', 'M0 -137 L11 -120 L0 -103 L-11 -120Z');
          path('#ffc89894', 'M0 -129 L6 -120 L0 -111 L-6 -120Z');
          path(color + 'bc', 'M-12 -103 L0 -90 L12 -103 M0 -90 V-52', 1);
          halo(0, -142, 18, 28, color, 0.46);
          if (i < 6)
            local(
              0,
              0,
              () => {
                circ('#ffd891bf', 0, -142, 5, 5, 1.3);
                poly(color + '80', 0, -98, 4, -86, 0, -80, -4, -86);
              },
              1,
              1,
              PI / 24,
            );
        },
        1,
        1,
        (i * PI) / 12,
      );
    }
    // Soften the edge where the projector runs out of haze.
    pen.ctx.globalCompositeOperation = 'destination-in';
    const feather = pen.ctx.createRadialGradient(0, 0, 68, 0, 0, 187);
    feather.addColorStop(0, '#ffffff00');
    feather.addColorStop(0.35, '#ffffff');
    feather.addColorStop(0.65, '#ffffff');
    feather.addColorStop(1, '#ffffff00');
    block(feather, -200, -200, 400, 240);
    block(vert(-48, 0, '#ffffff', '#ffffff00'), -200, -200, 400, 240);
    pen.ctx = old;
    return sheet;
  }

  function stageLight(v: ShowPlan, t: number, b: number, q: number, heat: number) {
    const { X, F } = v;
    const scale = P ? 1.32 : 1.21;
    const y = F - 44 * scale;
    const reach = (P ? 1.01 : 0.94) * (0.87 + 0.13 * heat);
    const strength = heat * (0.76 + 0.09 * b);
    pen.ctx.save();
    pen.ctx.globalCompositeOperation = 'screen';
    if (heat > 0) {
      alpha(strength, () =>
        pen.ctx.drawImage(
          v.projection,
          X - 200 * reach,
          y - 199.5 * reach,
          400 * reach,
          220 * reach,
        ),
      );
      for (let i = -5; i <= 5; i++) {
        const a = (i * PI) / 12;
        const glint = (0.5 + 0.5 * cos(t * TAU * 0.52 - abs(i) * 0.82)) ** 3;
        halo(
          X + sin(a) * 120 * reach,
          y - cos(a) * 120 * reach,
          21,
          24,
          i % 2 ? B : '#ffb67e',
          strength * glint * 0.53,
        );
        beam(
          X,
          y,
          X + sin(a) * reach * 175,
          y - cos(a) * reach * 175,
          i % 2 ? B : '#a694ff',
          16,
          strength * (0.32 + 0.11 * cos(6 * t - i)),
        );
      }
      halo(X, F + 6, 200, 43, '#67dae1', heat * 0.29);
    }
    // The pools at the feet of the pipes continue as broken streaks on the floor.
    for (const j of [-1, 1]) {
      const x = X + j * 55 * scale;
      halo(x, F - 56, 43, 87, '#ff944d', q * 0.39);
      halo(x, F - 86, 38, 51, '#ffcf80', q * (0.19 + 0.12 * b));
      for (let i = 0; i < 4; i++) {
        const c = i % 2 ? '#ffcd85' : '#ed8560';
        beam(
          x + j * 5 * i,
          F - 54 - i * 8,
          x + j * (44 + i * 22),
          F - 170 - i * 13,
          c,
          12,
          q * (0.21 + 0.06 * sin(t * 2 + i)),
        );
      }
    }
    pen.ctx.restore();
  }

  function stageReflection(v: ShowPlan, t: number, b: number, q: number, heat: number) {
    const { X, F } = v;
    pen.ctx.save();
    pen.ctx.globalCompositeOperation = 'screen';
    if (heat > 0) {
      alpha(0.32 * heat, () =>
        local(X, F + 10, () => pen.ctx.drawImage(v.projection, -174, -136, 348, 143), 1, -0.5),
      );
    }
    for (const j of [-1, 1]) {
      const c = j < 0 ? '#efa26f' : '#65c5cb';
      const x = X + j * (P ? 64 : 57);
      halo(x, F + 22, 49, 21, c, q * 0.23);
      for (let i = 0; i < 25 - 8 * pen.detail; i++) {
        const dy = i * 2.35;
        const cx = x + j * dy * 0.14 + sin(i * 37.6 + t) * 6;
        const length = 4 + 12 * (1 + sin(i * 14.8));
        alpha(q * (1 - i / 25) * (0.19 + 0.12 * b), () =>
          line(c, 0.95, cx - length, F + 16 + dy, cx + length, F + 16 + dy),
        );
      }
    }
    pen.ctx.restore();
  }

  function party(v: ShowPlan, t: number, b: number, q: number, heat: number) {
    const { X, F, R } = v;
    stageLight(v, t, b, q, heat);
    organGlow(v, t, b, q);

    illuminate(() => {
      washes(v, t, b, Math.min(q, 1.08) * 0.51);
      pen.ctx.globalCompositeOperation = 'lighter';
      for (const j of [-1, 1]) {
        const c = j < 0 ? C : B;
        halo(X + j * R * 0.75, F - 17, 119, 57, c, (0.2 + 0.09 * b) * q);
        beam(X + j * R * 1.35, F - 147, X - j * 64, F + 77, c, 32, q * 0.19);
      }
      pen.ctx.globalCompositeOperation = 'screen';
      for (const [x, y, a, l, i] of v.lights) {
        const z =
          (0.38 + 0.18 * sin(i * 0.36 + t * 4) + 0.14 * sin(i * 0.68 + t * 2) + b * 0.18) * l;
        if (y === v.F) continue;
        alpha(q * 0.5, () => block(vert(y - z, y, A, C + '12'), x, y - z, a * 0.48, z));
      }
      for (const [x, y, c, d] of v.windows)
        halo(x, y, d * 0.72, 110, c, 0.052 * q * (1 + sin(t * 0.9 + x) + b));

      for (const [x, y, s, c] of v.rays) {
        const dir = s;
        for (let i = 0; i < 4 - pen.detail; i++) {
          const phi = 0.16 + i * 0.115 + 0.105 * sin(t * 0.71 + s) + b * 0.023 + 0.41;
          const u = x + dir * cos(phi) * w * 0.73,
            z = y - sin(phi) * h * 0.86;
          beam(x, y, u, z, c, 18, 0.095 * q);
          alpha(q * (0.33 + b * 0.14), () =>
            line(grad(x, y, u, z, c, c + '83', c + '00'), i % 2 ? 0.83 : 1.55, x, y, u, z),
          );
        }
        halo(x, y, 33, 18, c, (0.46 + b * 0.31) * q);
      }
      for (let i = 0; i < 8; i++) {
        const x = X + w * 0.3 * sin(i + t * 0.18);
        halo(x, F - 9 + sin(t * 0.26 + i * 7) * 22, 95, 21, i % 2 ? B : C, (0.071 + b * 0.035) * q);
      }
      for (let i = -1; i <= 1; i += 2) {
        const u = X + i * R;
        halo(u, F + 32, 100, 28, B, 0.055 * q * (1 + b));
        beam(u, F + 9, X + i * R * (1.71 + sin(t * 0.75) * 0.6), -50, i > 0 ? A : B, 94, q * 0.2);
      }
    });
  }
  function crowdScene(v: ShowPlan, t: number, b: number, q: number, win: number, heat: number) {
    const { X, Y, F, R } = v;
    {
      local(
        X,
        F,
        () => {
          pen.ctx.translate(-X, -F);
          pipeLight(v, t, b, q, win);
        },
        P ? 1.32 : 1.21,
      );
      stageReflection(v, t, b, q, heat);
    }
    broadcast(v.feed, t, q);
    if (pen.detail < 1.5)
      for (const [x, y, s, c, f] of v.figures) person(x, y - b * 1.6, s, c, true, t * 3, f);
    local(w, F + (P ? 84 : 57), () => stairFriends(t), P ? 0.66 : 1);
    clubDancing(v.crowd, t, win, heat);
    if (win > 0) {
      for (const j of [-1, 1]) {
        halo(X + j * R, F - 40, 142, 87, A, win * 0.4);
        for (let n = 0; n < 6; n++)
          beam(X + j * R * 0.4, F - 30, X + j * (R + n * 78), Y - 260, A, 10, win * 0.42);
      }
    }

    if (win > 0)
      alpha(win, () => {
        for (const [x, y, , l] of v.dust)
          local(
            x + sin(y + t * 3) * 28,
            (y + (t - pen.victory) * l * 16) % h,
            () => block(l > 8 ? A : B, -1, -3, 2, 6),
            1,
            1,
            t * 3 + x,
          );
      });
  }
  return { crowdScene, party, organFront, roseProjection, arenaFeed };
}
