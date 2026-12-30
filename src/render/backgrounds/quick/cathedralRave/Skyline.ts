import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createStone } from '@/render/backgrounds/quick/cathedralRave/Stone';
export function createSkyline(
  brush: ReturnType<typeof createBrush>,
  stone: ReturnType<typeof createStone>,
) {
  const {
    X,
    R,
    F,
    abs,
    local,
    pen,
    alpha,
    path,
    grad,
    line,
    circ,
    r,
    block,
    P,
    halo,
    B,
    poly,
    neon,
    label,
    w,
    sin,
    vert,
    h,
    rnd,
    Y,
    A,
    pick,
    C,
    lightWindow,
    ink,
    masonry,
    wallArch,
    surface,
    D,
  } = brush;
  const { roseRuin, pier, ruins, vault, organ } = stone;

  function glassFloor() {
    for (let j = -2; j < 4; j++) {
      const u = X + j * R * 0.32,
        z = F + 49 + abs(j) * 4;
      const col = ['#bd6783', '#edb06f', '#69bbbf', '#558fcb', '#ff8876', '#9d8acd'][j + 2];
      local(
        u,
        z,
        () => {
          pen.ctx.transform(1, 0.08, 0.54, 0.32, 0, 0);
          alpha(0.55, () => {
            path(grad(0, -38, 0, 82, col, col + '11'), 'M0 -43 Q-37 -24 0 92 Q37 -24 0 -43Z');
            line(col, 1.8, 0, -43, 8, -12, 0, 24, -8, -12, 0, -43);
            circ(col, 0, -18, 14, 14, 2);
          });
        },
        1,
      );
      for (let i = 0; i < 60; i++) {
        const offset = r(-15, 75);
        block(col + '69', u + r(-26, 22) + offset * 0.41, z + offset, r(2, 18), r(0.35, 1.2));
      }
    }
  }

  function futureDistrict() {
    const crown = F - (P ? 335 : 210),
      tower = X + R * 0.39;
    const amber = '#ffac69',
      pink = '#ff4d9e';
    halo(X, crown + 32, 144, 157, '#64149b', 0.92);
    halo(tower, crown + 42, 88, 104, '#5351cb', 0.53);
    for (let i = 0; i < 13; i++) {
      const x = X + R * (i - 6) * 0.13;
      const y = crown + 40 + ((i * 37) % 57);
      const a = 5 + ((i * 7) % 6);
      block('#184171', x - a, y, a * 2, F - y);
      block('#132e5d', x, y, a, F - y);
      if (i % 2) block('#173357', x - 3, y - 9, 6, 9);
      line('#528da6', 0.7, x, y - 19, x, y);
      block(i % 2 ? pink : amber, x - 1, y - 20, 2, 1.5);
      for (let j = 2; j < 110; j += 4)
        block((j + i) % 3 ? '#3e94ad' : '#dd8098', x - a + 1, y + j, a - 2, 0.9);
    }
    // The transit decks converge toward the far end of the district.
    for (const j of [-1, 1]) {
      const end = X + j * R;
      const y = crown + (P ? 120 : 84);
      line('#101e47', 5, X, y, end, y - 28);
      line(j > 0 ? pink : B, 1, X, y - 2, end, y - 30);
      for (let i = 0; i < 8; i++) block(amber, X + (j * R * i) / 8, y - i * 3.5, 2, 1);
    }
    local(tower, crown, () => {
      const base = F - crown;
      poly('#102049', -17, base, -15, 66, -8, 40, 8, 40, 16, 56, 19, base);
      poly('#101234', -11, 6, -6, -2, 0, -13, 7, -4, 11, 6, 6, 26, -6, 26);
      for (const j of [-1, 1]) {
        poly('#17143b', j * 5, 35, j * 24, 25, j * 17, 38, j * 7, 42);
        neon(B, 0.8, j * 6, 39, j * 16, 36, j * 24, 25);
        halo(j * 15, 39, 7, 22, B, 0.7);
      }
      poly('#283768', -14, base, -13, 61, -4, 40, 0, base);
      for (const j of [-1, 1]) {
        line('#182346', 2, j * 4, 11, j * 4, -18);
        neon(pink, 0.9, j * 4, -17, j * 4, -22);
        line(B, 1, j * 7, 21, j * 7, 45, j * 13, 63, j * 13, base);
        for (let i = 0; i < 21; i++)
          block(i % 4 ? '#489ab6' : amber, j * 8 - 3, 65 + i * 4, 6, 1.6);
      }
      for (let i = 0; i < 2; i++) {
        const y = 9 + i * 15,
          a = [13, 26][i];
        circ('#151634', 0, y + 3, a, 5);
        circ('#4b477a', 0, y, a, 4);
        circ('#211c4f', 0, y, a - 3, 2.7);
        circ(i === 1 ? pink : B, 0, y, a, 4, 1.2);
        for (let j = -2; j <= 2; j++) block(amber, j * a * 0.35, y + 5, 1.6, 1.4);
      }
      halo(0, 24, 43, 13, pink, 0.47);
      for (let k = 0; k < 8; k++) block(k % 2 ? pink : amber, -12 + k * 3, 15, 1, 6);
      neon(pink, 1.2, -4, 51, -4, 91, 2, 96, 2, 128);
      neon(B, 1, 1, -29, 1, 12);
      circ(amber, 1, -29, 1.7);
    });
    const y = crown + (P ? 82 : 68);
    local(
      X + (P ? -4 : 3),
      y - 20,
      () => {
        const tint = '#ffa66d';
        halo(0, -25, 44, 55, pink, 0.7);
        poly('#fa4a913b', -5, 0, -17, -26, 17, -26, 5, 0);
        circ('#92276198', 0, -26, 16);
        circ(tint, 0, -26, 16, 16, 1.1);
        for (const i of [5, 11]) circ('#ffc782b5', 0, -26, i, 16, 0.7);
        for (let i = -2; i <= 2; i++) {
          const a = Math.sqrt(256 - i * i * 25);
          line('#ffc782cc', 0.65, -a, -26 + 5 * i, a, -26 + 5 * i);
        }
        local(0, -26, () => circ('#ffe1a3', 0, 0, 22, 5, 1.2), 1, 1, -0.36);
        neon(pink, 1.7, -9, 0, 9, 0);
      },
      P ? 0.79 : 0.87,
    );
    local(X - R * 0.08, y, () => {
      block('#112246', -15, 0, 30, F - y);
      block('#20345f', -18, 12, 9, F - y);
      poly('#1a2e59', -15, 0, -6, -16, 11, -16, 15, 0);
      neon(B, 1, -15, 0, -6, -16, 10, -16);
      block('#431848', -10, 6, 22, 44);
      for (let j = 0; j < 20; j++) block('#952d68', -10, 7 + j * 2, 22, 0.6);
      halo(0, 23, 29, 39, pink, 0.58);
      circ('#ffcb90', 1, 21, 8, 8, 1.2);
      line('#ffcea1', 1.8, -7, 22, -3, 22, 0, 16, 3, 26, 6, 21, 9, 21);
      label('BW', 1, 41, 9, '#ffdea4');
      for (let i = 0; i < 10; i++) block(i % 3 ? B : pink, -11, 55 + i * 6, 20, 1.2);
    });
  }

  // Vehicles wrap outside the canvas. The masonry and stained glass occlude them naturally.
  const airLanes = [
    [0.52, 0.038, 0.42, -0.05, 0.28],
    [0.76, -0.047, 0.19, 0.07, 0.46],
    [1.03, 0.055, 0.06, -0.055, 0.64],
  ];

  function airTraffic(t: number, X: number, F: number) {
    const top = F - (P ? 335 : 210);
    for (const [size, speed, offset, slope, level] of airLanes) {
      const dir = Math.sign(speed);
      const phase = t * speed + offset;
      const i = Math.floor(phase);
      const dx = (w + 100) * (phase - i - 0.5);
      const y = top + level * (P ? 332 : 187) + slope * dx + sin(t * 1.6 + i) * 1.3;
      const light = i % 2 ? '#ffb261' : dir > 0 ? '#ff5587' : '#6deaff';
      const scale = size * (P ? 0.78 : 1);
      alpha(pen.mode ? 0.57 : 0.94, () => {
        local(
          X + dx,
          y,
          () => {
            line(grad(-34, 0, -7, 0, light + '00', light), 1.6, -34, 0, -7, 0);
            if (i % 2) {
              poly('#161331', -14, -6, 5, -6, 13, -1, 12, 3, -13, 3);
              block('#aa5361', -14, -6, 13, 6);
              poly('#81dffe', 2, -5, 5, -5, 10, -2, 2, -2);
              for (let k = 0; k < 3; k++) block('#ffd391', -12 + 4 * k, -4, 2, 2);
            } else {
              poly('#0c1631', -13, -5, -6, -3, -1, -7, 6, -7, 10, -3, 15, -2, 13, 2, -10, 3);
              poly('#82d7ef', -4, -3, 0, -6, 5, -6, 9, -3);
              line('#da6982', 0.9, -11, -2, -6, -1, 10, -1);
            }
            line(light, 1.3, -10, 2, 9, 2);
            block('#ffca8d', 10, -2, 4, 1.8);
            block(light, -12, -2, 4, 3);
            if (size > 0.5) {
              halo(-10, 1, 13, 6, light, 0.6);
              for (const j of [-1, 1]) {
                line('#1b1b42', 3, j * 7 - 2, 3, j * 7 + 2, 3);
                line(B, 1, j * 7 - 2, 4, j * 7 + 2, 4);
                halo(j * 7, 5, 5, 4, B, 0.6);
              }
            }
          },
          dir * scale,
          scale,
          Math.atan(slope),
        );
      });
    }
  }

  function skyline() {
    block(vert(0, F, '#080d38', '#1249a4', '#00d6ee', '#ff7363', '#22396e'), 0, 0, w, h);
    for (let i = 0; i < 320; i++) circ('#b1d6fc99', rnd() * w, rnd() * Y, r(0.18, 0.92));
    const horizon = F - 57;
    for (let i = 0; i < 5; i++) {
      const u = X + (i - 2) * R * 0.35,
        z = F - (P ? 242 : 156) + sin(i * 4) * 39;
      block('#084468', u - 9, z, 18, F - z);
      block('#12284e', u - 4, z - 11, 9, 13);
      neon(B, 0.9, u, z - 32, u, z - 10);
      line(B, 1, u - 8, z, u - 8, F);
      for (let j = 4; j < 100; j += 5) block(j % 3 ? B : A, u - 6, z + j, 11, 1);
    }
    for (let i = 0; i < 21; i++) {
      const xx = r(0, w),
        z = r(20, Y * 0.77);
      halo(xx, z, r(46, 156), r(3, 12), '#af80b9', 0.095);
    }
    for (let layer = 0; layer < 3; layer++) {
      const c = ['#216797', '#133961', '#101d44'][layer];
      for (let x = 0; x < w;) {
        const a = r(10, 38),
          v = horizon + layer * 31 - r(22, 98) * (1 + abs(x - X) / 400);
        block(c, x, v, a, F - v + 4);
        if (rnd() < 0.42) {
          poly(c, x, v, x + a * 0.42, v - 23, x + a, v);
          block(c, x + a * 0.45, v - 33, 1.4, 34);
          block('#ff9b80', x + a * 0.45, v - 33, 1.5, 2);
        }
        for (let j = 3; j < a - 2; j += 4)
          for (let f = v + 3; f < F; f += 6)
            if (rnd() < 0.39) block(pick(['#ffb28899', '#f7a274', '#4a8eab']), x + j, f, 1.5, 2.1);
        x += a + 1;
      }
    }
    futureDistrict();
    halo(X, F - 79, w * 0.45, 100, B, 0.32);
    for (const j of [-1, 1]) {
      const x = X + j * R * 0.68,
        y = F - (P ? 229 : 136),
        col = j < 0 ? C : B;
      block('#112248', x - 11, y, 22, F - y);
      for (let i = 0; i < 24; i++) {
        block('#084b6d', x - 9, y + 3 + i * 6, 18, 3);
        if (i % 4 === 0) block(col, x + 4, y + i * 6, 5, 1.3);
      }
      block('#261939', x - 8, y + 7, 16, 50);
      neon(col, 1, x - 9, y + 57, x - 9, y + 6, x + 8, y + 6, x + 8, y + 57);
      if (j < 0) {
        for (let i = 0; i < 4; i++) label('WAVE'[i], x, y + 20 + i * 10, 10, col);
      } else {
        for (let i = 0; i < 4; i++) {
          const v = y + 12 + i * 11;
          neon(i === 0 ? A : B, 1.5, x - 5, v + 6, x, v, x + 5, v + 6);
        }
        for (let k = 0; k < 3; k++) {
          const v = y + 67 + k * 13;
          poly('#171538', x - 11, v, x + 14, v - 4, x + 14, v + 4, x - 11, v + 6);
          line(k % 2 ? C : B, 1.3, x - 11, v + 5, x + 14, v + 3);
        }
      }
      halo(x, y + 30, 30, 65, col, 0.36);
    }
  }

  function cathedralWalls() {
    for (const s of [-1, 1]) {
      if (s === -1) roseRuin();
      const count = P ? 3 : 4;
      for (let i = 0; i < count; i++) {
        const d = R * (1 + i * 0.7),
          x = X + s * d,
          top = Y - 95 - i * 59 + (s > 0 ? 29 : -25),
          base = F + 14 * i,
          span = R * 0.69;
        local(
          x,
          0,
          () => {
            const breakY = top - 29 - i * 5;
            poly(
              vert(breakY, base, '#302948', '#302445', '#181a31'),
              -10,
              base,
              -8,
              breakY,
              2,
              breakY - 17,
              8,
              breakY - 16,
              15,
              breakY - 29,
              29,
              breakY - 22,
              38,
              breakY - 44,
              64,
              breakY - 52,
              span,
              breakY - 78,
              span + 18,
              base,
            );
            lightWindow(
              span * 0.49,
              top - 12,
              span * 0.288,
              base - top - 12,
              i % 2 ? B : '#2484ff',
            );
            let last = breakY;
            for (let j = 0; j < span; j += 7) {
              const b = breakY - j * 0.78 - r(1, 12);
              block('#3c3352', j, b, 7, last - b + 12);
              line('#d68f99', 1, j, b, j + 6, b);
              last = b;
            }
            if (s === -1 && i === 0) return;
            const rib = 'M0 ' + top + ' Q0 ' + (top - 61) + ' -' + (31 + i * 5) + ' ' + (top - 94);
            pen.ctx.lineCap = 'butt';
            path(ink, rib, 16 + i * 4);
            path('#635167', rib, 11 + i * 2);
            path('#d98079', rib, 1.5);
            local(
              -31 - i * 5,
              top - 94,
              () => {
                poly('#56344a', -7, 5, -11, -5, -5, -4, -1, -10, 5, -5, 9, -7, 7, 2, 3, 7);
                line('#fc9278', 1, -11, -5, -5, -4, -1, -10, 5, -5, 9, -7);
                line(ink, 1, -1, -8, 2, 1, -1, 4, 7, 11);
              },
              1 + i * 0.11,
            );
            for (let z = 1; z < 6; z++) {
              const f = z / 6;
              line(
                ink,
                1,
                -(31 + i * 5) * f * f - 6,
                top - 122 * f + 28 * f * f + 3,
                -(31 + i * 5) * f * f + 5,
                top - 122 * f + 28 * f * f - 3,
              );
            }
          },
          s,
          1,
        );
        pier(x, top, base, 8 + i * 5, -s, true);
      }
    }
    ruins();
    // A surviving transverse rib still joins the two sides.
    const a = P ? 176 : 323,
      ap = P ? 35 : -63;
    vault(X, ap, a, Y - ap - 54, '#524260', 1.72);
    for (const s of [-1, 1]) {
      const xx = X + a * s;
      pier(xx, Y - 56, F + 57, 21, -s, true);
      for (let i = 0; i < 14; i++) {
        const u = xx + s * i * 11,
          y = Y - 73 - r(10, 54) - i * 18;
        block('#1d1833', u - 7, y, 16, F - y);
        block('#80556b', u - 7, y, 16, 2);
        masonry(u - 7, y, 16, F - y, 9, '#b4797d');
      }
    }
    for (const side of [-1, 1]) {
      const a = side < 0 ? 0 : w;
      const b = side < 0 ? 1 : -1;
      local(
        a,
        F,
        () => {
          const xx = P ? 29 : 41;
          wallArch(xx, -156, xx * 0.78, 160, vert(-156, 0, '#090d24', '#403057', '#13142d'));
          line('#8d5367', 1, xx, -156, xx, -118);
          circ('#f7a868', xx, -112, 2.4, 6);
          halo(xx, -112, 23, 48, A, 0.33);
          for (let i = 0; i < 34; i++) {
            const p = r(-2, xx * 2),
              y = -r(1, 21);
            poly(
              pick(['#1c152d', '#2d2745', '#3a2f4d']),
              p,
              0,
              p - 12,
              y,
              p + 3,
              y - 9,
              p + 10,
              y,
              p + 12,
              0,
            );
            line('#b86776', 0.8, p - 12, y, p + 3, y - 9, p + 10, y);
          }
        },
        b,
        1,
      );
    }

    for (const s of [-1, 1]) {
      const ux = X + s * R * 1.3;
      organ(ux, F - 16, R * 0.49, 95, 11);
    }
  }

  function paving(city: HTMLCanvasElement) {
    const reflection = surface(w, Math.ceil(F)),
      ctx = reflection.getContext('2d')!;
    ctx.setTransform(pen.ctx.getTransform().inverse());
    ctx.drawImage(city, 0, 0);
    ctx.drawImage(pen.ctx.canvas, 0, 0);
    block(vert(F, h, D, '#21203d', '#111328', '#0c0b21'), 0, F, w, h - F);
    pen.ctx.save();
    pen.ctx.translate(0, F);
    pen.ctx.scale(1, -0.77);
    pen.ctx.globalAlpha = 0.195;
    for (let row = 0; row < Math.min(F, (h - F) / 0.77); row += 2)
      pen.ctx.drawImage(
        reflection,
        0,
        F - row - 2,
        w,
        2,
        Math.sin(row * 0.7) * 1.5,
        -row - 2,
        w,
        2,
      );
    pen.ctx.restore();
    for (let j = -20; j <= 20; j++) {
      const d = j * 100;
      line('#0c0b208f', 1, X + (d * (F - Y)) / (h - Y), F, X + d, h);
      line('#c79ab51c', 0.75, X + (d * (F - Y)) / (h - Y) + 1, F, X + d + 1, h);
    }
    for (let yy = F; yy < h; yy += (yy - Y) * 0.2) {
      block('#090921b0', 0, yy, w, 1.3);
      block('#cca5cd29', 0, yy + 1.6, w, 0.8);
    }
    for (let i = 0; i < 1200; i++) {
      const xs = [X, X - 57, X + 49, X - R * 1.4, X + R * 1.4],
        z = r(0, 1),
        x = pick(xs) + r(-1, 1) * (30 + z * 98);
      alpha((1 - z * 0.87) * r(0.04, 0.33), () =>
        block(pick([A, B, C]), x, F + z * (h - F), r(2, 27), r(0.3, 1.5)),
      );
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x1 = X + s * (R + 25 + i * 5),
          x2 = X + s * (w * 0.44 + 18 * i);
        line(i % 2 ? ink : '#82749c68', i % 2 ? 2 : 1, x1, F, x2, h);
      }
    }
  }
  return { skyline, cathedralWalls, airTraffic, paving, glassFloor };
}
