import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createFigure } from '@/render/backgrounds/quick/cathedralRave/Figure';
export function createHall(
  brush: ReturnType<typeof createBrush>,
  figure: ReturnType<typeof createFigure>,
) {
  const {
    pen,
    block,
    vert,
    masonry,
    fracture,
    local,
    r,
    circ,
    line,
    path,
    texture,
    monitors,
    ink,
    wire,
    plate,
    label,
    creeper,
    X,
    F,
    P,
    B,
    box,
    C,
    pick,
    A,
    halo,
    rays,
    fans,
    mix,
    wallArch,
    neon,
    poly,
    cup,
    rail,
    person,
    arcade,
    w,
    pennant,
    candles,
    ivy,
    h,
    R,
    Y,
    sin,
    TAU,
    cos,
    paddle,
    clubLayout,
    pool,
  } = brush;
  const { cream, shell } = figure;

  function stairMural() {
    // The bricks end at the underside of the stair stringer.
    const wall = new Path2D('M-225 16 L-97 -138 H-49 V18 H-225Z');
    pen.ctx.save();
    pen.ctx.clip(wall);
    block(vert(-132, 20, '#141429', '#593047', '#342237'), -229, -140, 190, 165);
    masonry(-229, -140, 190, 165, 8, '#da8567');
    fracture(-111, -97, 55, -0.21);
    local(-141, -32, () => {
      pen.ctx.scale(0.78, 0.76);
      pen.ctx.transform(1, -0.72, -0.16, 1, 0, 0);
      for (let i = 0; i < 130; i++) {
        const u = r(-50, 49);
        circ(i % 2 ? '#ff466e9a' : '#5ee1caa3', u, r(-30, 25), r(0.3, 1.35));
      }
      for (let i = 0; i < 16; i++) {
        const u = r(-39, 38);
        line(i % 3 ? '#da446a' : '#53caba', r(0.7, 1.8), u, 3, u, r(10, 31));
      }
      const top =
        'M-43 0 L-42 -19 Q-21 -23 -40 -11 Q-22 -8 -43 0 M-25 -18 L-29 -2 L-19 -3 L-17 -20 Z M-12 -20 L-14 -3 L-5 -3 L-2 -22 M1 -4 L4 -21 L12 -5 L16 -24 M30 -22 L22 -21 L18 -6 L29 -7 M44 -25 L36 -23 L32 -7 L44 -10 M35 -16 L42 -17';
      const bottom =
        'M-35 3 L-32 21 L-22 8 L-20 21 L-9 0 M-10 21 L2 -2 L6 18 M-6 14 L7 9 M10 1 L14 16 L25 -5 M40 -7 L30 -4 L24 14 L40 9 M27 5 L37 1';
      for (const d of [top, bottom]) {
        local(1, 2, () => path('#0e0a1f', d, 8));
        path('#181128', d, 7);
        path(d === top ? '#ff705e' : '#43ddd5', d, 4);
        path(d === top ? '#ffc078' : '#d0fff1', d, 1.2);
      }
      path('#ff5377', 'M-43 32 Q-6 18 49 14 L20 24 M-56 -19 L-47 -13 M-52 -4 L-63 -2', 2);
    });
    for (let i = 0; i < 13; i++) block('#20112655', -225, 8 * i - 98, 163, 1);
    texture(-200, -81, 109, 91, 365);
    pen.ctx.restore();
  }

  function arenaWall() {
    for (const [u, v, s, tilt] of monitors()) {
      local(
        u,
        v,
        () => {
          for (const j of [-1, 1]) {
            line(ink, 3, j * 36, -25, j * 36, -240);
            line('#805d6b', 0.9, j * 36 - 1, -31, j * 36 - 1, -230);
            block(ink, j * 38 - 4, 29, 9, 10);
            line('#846677', 1, j * 38 - 4, 34, j * 38 + 5, 34);
          }
          wire(31, -29, 62, -104, 116, ink, 2.4);
          wire(37, -23, 76, -93, 110, '#574257', 1.3);
          plate(ink, -55, -34, 110, 70, 6);
          plate('#61475b', -53, -32, 106, 65, 4);
          plate('#211c32', -51, -30, 102, 61, 4);
          plate('#a3736d', -49, -28, 87, 56, 7);
          plate(ink, -48, -27, 85, 54, 6);
          for (const z of [-20, -8]) {
            circ('#b27960', 44, z, 4.7);
            circ('#110e21', 44, z, 3.8);
            line('#deb48b', 1.2, 42, z + 1, 46, z - 1);
          }
          for (let i = 0; i < 6; i++) block('#826778', 40, 3 + i * 2, 8, 1);
          block('#ff5b50', 43, 21, 3, 2);
          label('BW / 99', -5, 32, 4, cream);
          if (tilt < 0) creeper(41, -29, 13, 39, 6);
        },
        s,
        s,
        tilt,
      );
    }
  }

  function stage() {
    const x = X,
      y = F,
      a = P ? 1.14 : 1.08;
    local(
      x,
      y,
      () => {
        for (let j = 0; j < 6; j++) {
          const d = 86 + j * 6;
          block('#17152b', -d, j * 3, d * 2, 3);
          block(j === 1 ? B : '#89657d', -d, j * 3, d * 2, 0.75);
        }
        for (const s of [-1, 1]) {
          box(68 * s - 11, -44, 22, 44);
          box(68 * s - 10, -65, 20, 20);
          block(ink, 48 * s, -54, 2, 54);
          for (let j = 0; j < 4; j++) {
            const v = -54 + j * 7;
            block('#15111a', 48 * s - 3, v, 7, 5);
            block(j % 2 ? C : B, 48 * s - 2, v, 5, 1.6);
          }
        }

        for (let i = 0; i < 28; i++) block(pick([B, A, C]), -81 + i * 6, 7, 1.3, 1.2);
      },
      a,
    );
    for (const s of [-1, 1]) {
      const u = x + s * a * 80;
      halo(u, y - 36, 53, 31, s < 0 ? B : C, 0.42);
      rays.push([u, y - 34, s, s === 1 ? B : C]);
    }
    // Leave irregular breaks for the steps and the floor reflections.
    for (const [edge, depth, n] of [
      [-0.83, 36, 13],
      [-0.44, 24, 14],
      [-0.22, 47, 5],
      [0.21, 29, 8],
      [0.49, 49, 11],
      [0.77, 34, 8],
    ]) {
      const u = X + edge * (P ? 156 : 211),
        s = 0.52 + depth / 128;
      halo(u, y + depth - 19, 64, 40, edge < 0 ? C : B, 0.46);
      fans(u - n * 2.7, y + depth, u + n * 2.7, y + depth + 3, n, s, true);
    }
    halo(X, F + 25, 195, 36, C, 0.18);
  }

  function festoon(x: number, y: number, u: number, v: number, sag: number, n: number) {
    wire(x, y, u, v, sag);
    for (let i = 1; i < n; i++) {
      const t = i / n,
        px = mix(x, u, t),
        py = mix(y, v, t) + 2 * t * (1 - t) * sag;
      const c = [B, A, C][i % 3];
      line(ink, 1.5, px, py, px, py + 5);
      circ(c, px, py + 7, 2, 2.7);
      circ('#fffcd3', px, py + 6, 1);
      halo(px, py + 7, 14, 15, c, 0.47);
    }
  }

  function bar() {
    const s = P ? 0.66 : 1,
      base = F + (P ? 65 : 46);
    local(
      P ? 66 : 109,
      base,
      () => {
        block('#20152b', -128, -127, 226, 137);
        masonry(-128, -127, 226, 137, 8, '#da8567');
        for (let i = -1; i <= 1; i++) {
          const u = i * 68 - 9;
          wallArch(u, -120, 30, 125, vert(-110, 0, '#2c1633', '#ab503b', '#441630', ink));
          for (let row = 0; row < 3; row++) {
            const y = -41 - 16 * row;
            block('#220d23', u - 27, y, 54, 4);
            neon(A, 0.85, u - 24, y + 3, u + 24, y + 3);
            for (let j = 0; j < 9; j++) {
              const a = u + j * 5.5 - 24,
                b = r(4, 10),
                c = pick(['#53ecc4', '#e6823b', '#ffca53', '#cf3650']);
              block('#442037', a, y - b, 4, b);
              block(c, a + 1, y - b, 2, b);
              block(c, a + 1, y - b - 3, 1.5, 3);
              block('#ffc698', a, y - 4, 4, 2);
            }
          }
          halo(u, -54, 48, 57, A, 0.36);
        }
        {
          for (let j = 0; j < 12; j++) {
            const u = -120 + j * 18;
            poly(j % 2 ? '#831d51' : '#262548', u, -123, u + 18, -123, u + 11, -109, u - 7, -109);
            block('#3f1e41', u - 7, -109, 18, 5);
          }
          neon(C, 1.4, -116, -105, 94, -105);
        }
        for (const j of [-1, 0, 1]) cup(-56 + j * 13, -72, j ? 1 : 1.28);
        block(ink, -116, -131, 216, 9);
        rail(-117, -131, 98, -131, 17, 18);
        fans(-90, -132, 83, -132, 11, 0.94, false);
        for (const i of [-1, 1]) {
          line(ink, 2, i * 30, -122, i * 30, -101);
          person(i * 51, -8, 1.26, ink, false, 0, i + 3);
        }
        block(ink, -42, -106, 84, 24);
        neon(C, 1.5, -41, -105, 41, -105, 41, -83, -41, -83, -41, -105);
        label('S K Y B A R', 0, -89, 12, '#ffd7af');
        halo(0, -92, 71, 32, C, 0.37);
        block('#30162b', -116, -29, 209, 36);
        neon(A, 2, -116, -30, 93, -30);
        for (let i = -110; i < 92; i += 8) block('#804045', i, -25, 2, 28);
        for (const i of [-80, -35, 7, 61]) {
          line(ink, 4, i, 3, i, -15);
          block('#ad5846', i - 8, -17, 16, 4);
          circ(ink, i, 3, 8, 2);
          block('#ffca8a', i + 5, -36, 4, 5);
        }
        person(-36, 4, 1.68, ink, false, 0, 4);
        person(-15, 6, 1.52, ink, false, 0, 6);
        arcade(78, 10, 0.79, B, 'PRISM');
        person(59, 15, 1.36, ink, false, 0, 1);
        halo(-25, 13, 121, 22, A, 0.29);
        for (let i = 0; i < 94; i++)
          block(pick([A + '35', C + '3a', B + '50']), r(-90, 80), r(9, 53), r(1, 22), 1);
      },
      s,
    );
  }

  function balcony() {
    local(
      w,
      F + (P ? 84 : 57),
      () => {
        const col = '#6693af';
        block('#171023', -153, -149, 165, 10);
        for (let i = -140; i < 10; i += 35) {
          line(ink, 10, i, -144, i, 16);
          line(col, 1.5, i - 3, -144, i - 3, 16);
          line(ink, 5, i, -108, i + 32, -142);
          line(col, 1, i, -142, i + 33, -109);
        }
        fans(-146, -149, -5, -149, 12, 0.87, false);
        rail(-156, -148, 5, -148, 14, 15);
        neon(C, 1.4, -153, -143, 0, -143);
        pennant(-42, -140, 0.88, B);
        stairMural();
        const n = 21;
        for (let i = 0; i < n; i++) {
          const x = -225 + i * 6,
            y = -i * 7;
          block('#0c0b21', x, y, 7, 18);
          block(col, x, y, 8, 1.7);
          block('#4f3752', x, y + 3, 7, 2);
        }
        line(ink, 7, -225, 15, -97, -134);
        if (!P) person(-122, -119, 1.04, ink, false, 0, 17);
        rail(-225, 0, -100, -147, 15, 20);
        for (let i = 0; i < 11; i++) block(i % 2 ? A : B, -223 + i * 12, -14 * i + 8, 4, 2);
        box(-90, -70, 38, 72);
        box(-88, -104, 34, 34);
        for (let j = 0; j < 3; j++) candles(-113 + 35 * j, 4, 0.72);
      },
      P ? 0.66 : 1,
    );
  }

  function club() {
    {
      for (const side of [-1, 1])
        local(
          side === -1 ? 0 : w,
          0,
          () => {
            const y = P ? 317 : 161,
              u = P ? 148 : 221;
            line(ink, 7, 0, y, u, y + 22);
            line('#b77a78', 1, 0, y - 3, u, y + 19);
            for (let j = 0; j < 12; j++) {
              const a = (j * u) / 12,
                b = a + u / 12,
                z = y + (22 * j) / 12;
              line('#1b1a34', 3, a, z, a, z + 14, b, z + 2);
              line('#736480', 1, a, z + 14, b, z + 2);
            }
            fans(12, y - 3, u - 9, y + 19, 10, 0.66, false);
            rail(0, y, u, y + 22, 16, 12);
            for (const j of [47, u - 14]) line(ink, 3, j, -10, j, y + 17);
            festoon(0, y - 100, u, y - 45, 73, 14);
            ivy(u * 0.32, y, 13);
            ivy(u - 11, y + 20, 7);
          },
          -side,
          1,
        );
      festoon(-8, P ? 56 : -40, w * 0.68, P ? 130 : 41, 155, 28);
      festoon(w * 0.68, P ? 130 : 41, w + 6, P ? 10 : -26, 92, 12);
      for (let j = 0; j < 21; j++) {
        const a = r(15, 77),
          x = r(0, w),
          y = r(F + 15, h);
        circ('#070f29a3', x, y, a, a * 0.084);
        for (let i = 0; i < 6; i++)
          block(
            i % 2 ? B + '38' : C + '60',
            x + r(-a * 0.6, a * 0.5),
            y + r(-4, 4),
            r(4, a * 0.54),
            0.96,
          );
      }
    }
    bar();
    balcony();
    for (const side of [-1, 1]) {
      const u = X + side * R * 1.12;
      for (const j of [-7, 7]) line(ink, 1, u + j, 0, u + j, Y - 85);
      for (let i = 0; i < 5; i++)
        local(
          u,
          Y - 89 + i * 9,
          () => {
            block(ink, -11, 0, 22, 8);
            block('#594463', -10, 0.6, 19, 1);
            block(A, -8, 5, 4, 1);
          },
          1,
          1,
          -side * i * 0.06,
        );
    }
  }

  function decks(x: number, y: number, s: number) {
    local(
      x,
      y,
      () => {
        plate(ink, -36, -33, 72, 35, 3);
        line('#b47561', 2, -22, -31, -22, -38, 22, -38, 22, -31);
        block('#59405c', -33, -31, 66, 29);
        for (const x of [-22, 22]) {
          circ(ink, x, -15, 10.5);
          circ('#966279', x, -15, 8, 8, 1);
          circ('#483858', x, -15, 5);
        }
        line(A, 1.4, -30, -28, 30, -28);
        label('PRISM', 0, -18, 5, A);
        block(ink, -8, -15, 16, 10);
        circ('#6fc7de', -4, -10, 2);
        circ('#d85987', 4, -10, 2);
      },
      s,
    );
  }

  function teamBag() {
    plate(ink, -32, -26, 64, 28, 8);
    plate('#4b2845', -29, -23, 58, 22, 7);
    line('#a96458', 3, -15, -24, -9, -31, 9, -31, 15, -24);
    line('#fd816a', 1.5, -25, -17, 25, -17);
    label('KŌSEI', 0, -6, 9, '#ffb075');
    for (const j of [-1, 1]) line(ink, 3, j * 19, -22, j * 19, -2);
  }

  function landing() {
    // The camera is behind the friends. Their embroidered jackets face the viewer.
    const side = -1;
    local(
      0,
      h,
      () => {
        const y = P ? -58 : -69;
        poly('#100f24', 0, y, -205, -27, -225, 0, 0, 0);
        for (let j = 0; j < 3; j++) {
          line('#b46865', 1, 0, y + j * 13, -221, -25 + j * 13);
          line('#37213a', 7, 0, y + 6 + j * 13, -221, -19 + j * 13);
        }
        rail(-163, -27, 0, y, 12, 27);
        wire(-160, -41, 2, y - 14, 38, ink, 2.4);
        for (let i = -1; i <= 1; i++)
          local(
            -146 + i * 12,
            -21 + i * 6,
            () => {
              block(i ? cream : C, -12, -8, 24, 16);
              label(i ? 'CUP' : '7', 0, 1, 8, ink);
              block('#9e6358', -8, 4, 15, 1.5);
            },
            0.76,
            0.76,
            i * 0.41,
          );
        box(-41, y - 42, 48, 62);
        for (const i of [-52, -147]) {
          block('#9f3d54', i, -13, 9, 16);
          block(A, i, -14, 9, 2);
          label('BW', i + 4, -5, 4, cream);
        }
      },
      side * (P ? 0.79 : 1),
      P ? 0.79 : 1,
    );
  }

  function listeners(t: number) {
    const side = -1,
      scale = P ? 0.79 : 1;
    local(
      0,
      h,
      () => {
        local(-69, -12, () => {
          path('#15122a', 'M-32 19 L-28 -13 Q-22 -30 -5 -28 L13 -27 Q31 -24 34 19Z');
          path('#313258', 'M-29 17 Q-30 -22 -12 -25 L14 -23 Q28 -19 30 18Z');
          path('#a95554', 'M-28 -8 Q-26 -21 -12 -25 L16 -24 L26 -13 L10 -15 L-7 -10Z');
          path('#16132a', 'M-20 -29 Q-6 -36 14 -29 L18 -19 L-12 -21Z');
          local(
            0,
            -39,
            () => {
              {
                shell(-18, -16, 35, 31, '#645479', '#be91b5');
                plate('#211c40', -14, -12, 26, 22, 4);
                for (let i = -3; i <= 3; i++)
                  block(i < 0 ? C : B, 3 * i - 2, 6, 2, -9 - 5 * sin(t * 5 + i * 1.3));
                path(ink, 'M-19 -3 Q-19 -29 2 -22 Q20 -24 19 1', 6);
                path('#bd8599', 'M-19 -4 Q-17 -25 4 -23', 1.5);
                for (const j of [-1, 1]) {
                  circ(ink, j * 18, -1, 6, 11);
                  circ(A, j * 18, -1, 4, 7, 1.5);
                }
                return;
              }
              for (let i = 0; i < 12; i++) {
                const a = (i * TAU) / 12;
                circ('#18162e', 11 * cos(a), 10 * sin(a), 6 + (i % 3));
              }
              path('#764059', 'M-16 -5 Q-16 -19 -5 -17 Q1 -22 8 -16 Q-6 -14 -16 -5');
              line(A, 1, -15, -8, -10, -14, -5, -16);
              line('#9e5364', 3, -15, 5, -6, 2, 12, 4);
            },
            1,
            1,
            0.13 * sin(t * 3),
          );
          paddle(-5, -6, 0.43, '#cb9371', -0.52);
          paddle(5, -6, 0.43, '#cb9371', 0.52);
        });
        local(-112, -8, () => {
          path('#24142f', 'M-24 14 Q-28 -23 -5 -25 L11 -22 Q25 -18 25 12Z');
          path('#6a3455', 'M-21 12 Q-24 -12 -12 -21 L9 -21 Q20 -16 21 9Z');
          path('#302141', 'M-15 -12 L-5 -19 L12 -17 L16 -9 L8 0Z');
          local(
            0,
            -34,
            () => {
              path(
                '#922e55',
                'M-20 13 Q-8 9 -15 -3 Q-14 -20 2 -17 Q18 -16 14 -1 Q12 11 19 14 L3 11 L-5 5 L-4 12Z',
              );
              path('#da565c', 'M-14 -2 Q-10 -25 10 -13 Q-3 -13 -14 -2 M-9 5 L0 0 L12 10Z');
              path(ink, 'M-15 0 Q-13 -32 13 -12 Q17 -6 15 1', 4);
              path('#f0b67c', 'M-15 0 Q-12 -30 12 -12', 1.3);
              for (const j of [-1, 1]) {
                circ(ink, j * 14, 0, 6, 8);
                circ('#416775', j * 14, 0, 4, 6);
                circ(B, j * 14, 0, 3, 4, 1);
              }
            },
            1,
            1,
            0.13 * cos(t * 6.53),
          );
          path(ink, 'M-13 -32 Q-26 -18 -18 14', 1.5);
        });
      },
      side * scale,
      scale,
    );
  }

  function foreground() {
    const y = h - (P ? 163 : 73);
    block(vert(y - 45, h, '#10112800', '#19132c35', '#100e2090'), 0, y - 45, w, h - y + 45);
    for (let i = 0; i < 470; i++) {
      const x = r(0, w),
        z = r(y - 8, h),
        c = pick([A, B, C]);
      block(c + '35', x, z, r(2, 30), r(0.3, 1.3));
    }
    if (P)
      for (let i = 0; i < 3; i++) {
        const a = h - 122 + i * 12;
        block('#131125', 0, a, w, 11);
        block('#6f4158', 0, a, w, 1.1);
        block(i % 2 ? B : C, 0, a + 2, 83, 1);
      }
    const mirror = -1;
    local(
      w,
      h,
      () => {
        const x = 119,
          y = P ? -43 : -48;
        halo(x, y - 2, 146, 24, B, 0.14);
        circ('#100f24b0', x, y, 93, 6);

        cup(31, -6, 1.45);
        local(
          94,
          -1,
          () => {
            paddle(-5, -28, 0.61, A, 0.45);
            paddle(11, -28, 0.59, B, -0.46);
            teamBag();
          },
          0.84,
        );
        for (let i = 0; i < 3; i++)
          local(
            149 + i * 9,
            -11,
            () => {
              block(i === 1 ? '#e49573' : '#a34e58', -10, -9, 20, 19);
              label('BW', 0, -1, 7, ink);
              line(ink, 1, -7, 4, 7, 4);
            },
            0.7,
            0.7,
            0.28 * i - 0.5,
          );
        if (P) {
          local(226, -49, () => ladder(0, 0, 0.57));
          for (let j = 0; j < 3; j++) {
            local(
              34 + j * 15,
              -110,
              () => {
                block(j ? A : C, -6, -10, 13, 19);
                label(j ? '07' : 'VS', 0, -2, 7, ink);
                block('#17223b', -5, 1, 10, 5);
              },
              1,
              1,
              j * 0.16,
            );
          }
          wire(25, -119, 375, -119, 22, '#74596b', 1.8);
          for (let i = 0; i < 19; i++) {
            const f = i / 19;
            block(i % 2 ? A : B, 25 + 350 * f, -117 + 44 * f * (1 - f), 2, 3);
          }
        }
        if (!P) {
          box(-14, -105, 43, 78);
          pennant(12, -113, 0.42, B);
        }
      },
      mirror,
      1,
    );
    const layout = clubLayout();
    pool(layout.danceX, layout.floor, 91, B);
    pool(layout.photoX, layout.photoY, 81, C);
    pool(w / 2, h - 48, 55, A);
    landing();
    stack();
  }

  function ladder(x: number, y: number, s: number) {
    local(
      x,
      y,
      () => {
        plate(ink, -38, -61, 76, 62, 4);
        plate('#3a2840', -36, -59, 72, 57, 3);
        block('#12162f', -34, -57, 68, 53);
        label('NIGHT CUP', 0, -46, 8, A);
        for (const j of [-1, 1])
          local(
            0,
            0,
            () => {
              for (let i = 0; i < 4; i++) {
                const v = -38 + i * 9;
                block(i % 3 === 0 ? B : '#86618a', -31, v, 11, 2);
                line(
                  '#af7074',
                  1,
                  -20,
                  v + 1,
                  -16,
                  v + 1,
                  -16,
                  v + (i % 2 ? -4 : 5),
                  -11,
                  v + (i % 2 ? -4 : 5),
                );
              }
              line(j < 0 ? B : C, 1, -11, -33, -10, -33, -10, -15, -11, -15);
            },
            j,
            1,
          );
        cup(0, -15, 1);
        neon(C, 0.8, -31, -2, 31, -2);
        halo(0, -32, 45, 36, C, 0.14);
      },
      s,
    );
  }

  function stack() {
    const side = -1;
    local(
      0,
      h,
      () => {
        if (!P) {
          local(-290, -10, () => {
            ladder(0, -13, 0.86);
            line('#b97a5c', 2, -26, -13, -31, 10);
            line('#b97a5c', 2, 26, -13, 31, 10);
          });
        }
      },
      side,
      1,
    );
    const x = P ? 183 : 392;
    local(
      x,
      h,
      () => {
        poly('#382538', -92, 1, -72, -13, 81, -13, 94, 1);
        line('#a06259', 1, -73, -12, 81, -12);
        for (const j of [-17, 0, 21])
          local(
            j,
            -9,
            () => {
              block('#1e1a34', -9, -14, 18, 23);
              block(j ? A : C, -8, -12, 16, 3);
              circ(B, 0, -5, 4, 4, 0.9);
              label('CUP', 0, 4, 5, cream);
            },
            1,
            1,
            -0.28 + j * 0.03,
          );
        decks(51, -11, 0.66);
        for (const j of [-64, -51]) {
          block('#9e334c', j, -32, 8, 21);
          block('#ffad85', j, -32, 8, 2);
          label('B', j + 4, -19, 6, cream);
          line(A, 0.75, j + 1, -27, j + 1, -15);
        }
        wire(25, -14, -56, -11, 11, ink, 2);
      },
      P ? 0.68 : 1,
    );
  }
  return { club, arenaWall, stage, foreground, listeners };
}
