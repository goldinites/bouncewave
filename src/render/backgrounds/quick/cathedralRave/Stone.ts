import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
export function createStone(brush: ReturnType<typeof createBrush>) {
  const {
    ink,
    path,
    local,
    block,
    grad,
    A,
    texture,
    slate,
    poly,
    line,
    halo,
    circ,
    cos,
    TAU,
    abs,
    sin,
    lights,
    roseSite,
    pen,
    vert,
    masonry,
    wallArch,
    lightWindow,
    B,
    C,
    rosette,
    fracture,
    r,
    creeper,
    X,
    R,
    Y,
  } = brush;

  function vault(x: number, y: number, a: number, b: number, shade: string, sz: number) {
    // Raised ribs share the spring point of the supporting shafts.
    const j = y + b,
      d =
        'M' +
        (x - a) +
        ' ' +
        j +
        ' Q' +
        (x - a) +
        ' ' +
        (y + b * 0.44) +
        ' ' +
        x +
        ' ' +
        y +
        ' Q' +
        (x + a) +
        ' ' +
        (y + b * 0.44) +
        ' ' +
        (x + a) +
        ' ' +
        j;
    for (const [c, z] of [
      [ink, 15],
      [shade, 12],
      ['#14132b', 8],
      ['#594666', 5],
      ['#252239', 3],
      ['#bc8f8e98', 0.8],
    ] as const)
      path(c, d, z * sz);
  }

  function pier(x: number, top: number, bottom: number, a: number, sign: number, near: boolean) {
    const b = bottom - top;
    local(
      x,
      top,
      () => {
        block(grad(-a, 0, a, 0, '#100d23', '#282342', '#4d3e56', '#19172f'), -a, -8, a * 2, b + 4);
        for (let i = -2; i <= 2; i++) {
          const u = i * 0.417 * a,
            l = (i === 0 ? 0.37 : 0.217) * a;
          block(
            grad(
              u - l,
              0,
              u + l,
              0,
              '#100f22',
              '#24213c',
              i === 0 ? '#423850' : '#352c4b',
              '#201b31',
            ),
            u - l,
            0,
            2 * l,
            b,
          );
          block(i === 2 ? A + '73' : '#c6aed72a', u + l * 0.4, 0, 1.2, b);
        }
        for (let z = 9; z < b; z += Math.max(14, a * 1.4)) {
          block('#09092188', -a, z, a * 2, 1.1);
          block('#c3a2aa31', -0.7 * a, z + 1, 0.9 * a, 0.75);
        }
        texture(-a, 0, 2 * a, b, Math.round((a * b) / 35));
        for (const edge of [0, b - a * 1.32]) {
          for (let j = 0; j < 5; j++) {
            const spread = a * (edge ? 1 + j * 0.116 : 1.47 - j * 0.103);
            block(
              grad(-spread, 0, spread, 0, ink, slate, '#50415d', ink),
              -spread,
              edge + j * a * 0.25,
              spread * 2,
              a * 0.25,
            );
            block(j === 1 ? A + 'a0' : '#ae8b924d', -spread, edge + j * a * 0.25, spread * 1.91, 1);
          }
        }
        for (let i = -3; i <= 3; i++)
          poly(
            '#6a566d',
            i * a * 0.3,
            a * 0.27,
            i * a * 0.3 - a * 0.12,
            a * 0.4,
            i * a * 0.3,
            a * 0.83,
            i * a * 0.3 + a * 0.12,
            a * 0.4,
          );
        if (near) {
          const u = a * 0.49,
            v = b * 0.6;
          block('#160f23', u - 4, v - 5, 8, 18);
          line('#856050', 2, u, v, u + 9, v - 6, u + 9, v - 16);
          halo(u + 8, v - 16, 38, 74, '#ff712e', 0.39);
          block('#ffad69', u + 7, v - 23, 3, 14);
          circ('#ffdda5', u + 8, v - 23, 1.6, 4);
        }
      },
      sign,
      1,
    );
  }

  function organ(x: number, base: number, span: number, height: number, n: number) {
    for (let i = 0; i < n; i++) {
      const s = span / n,
        u = x - span * 0.5 + i * s,
        z = i / (n - 1),
        b =
          height *
          (0.45 + 0.23 * cos(z * TAU) + 0.25 * abs(cos(z * TAU * 1.6)) + 0.052 * sin(i * 2)),
        y = base - b;
      block(
        grad(u, 0, u + s, 0, '#21152f', '#825153', '#d69665', '#845455', '#371f37', '#160f28'),
        u,
        y,
        s * 0.95,
        b,
      );
      circ('#21152b', u + s * 0.47, y, s * 0.46, 1.2);
      block('#e8b378', u, y + 2, s * 0.8, 0.72);
      block('#201224', u + s * 0.18, base - b * 0.35, s * 0.57, 3);
      block('#271d32', u, base - 8, s, 2);
      lights.push([u, base, s, b, i]);
    }
  }

  function roseRuin() {
    const [x, y, scale] = roseSite();
    local(
      x,
      y,
      () => {
        const edge =
          'M-102 -114 L-69 -122 L-51 -109 L-29 -116 L-24 -106 L-8 -108 L-9 -98 L17 -96 L15 -87 L34 -83 L32 -68 L46 -61 L42 -50 L51 -45 L43 -35 L31 -38 L28 -24 L11 -17 L15 -6 L5 7 L-14 3 L-8 17 L-27 21 L-21 34 L-39 46 L-33 57 L-41 64 L-46 60 L-51 76 L-62 73 L-61 85 L-76 91 L-75 114 L-87 119 L-80 131 L-92 150 L-87 179 L-98 186 L-98 390';
        const boundary = new Path2D(edge + ' L-153 390 L-153 -158 L-105 -145Z');
        pen.ctx.save();
        pen.ctx.clip(boundary);
        block(vert(-90, 230, '#1c1c38', '#504059', '#232842', '#141527'), -160, -155, 330, 548);
        masonry(-159, -150, 317, 510, 10, '#b97164');
        for (let i = 0; i < 4; i++) {
          const u = -118 + i * 31;
          local(u, 92, () => {
            wallArch(0, 0, 12, 242, '#191a33');
            lightWindow(0, 9, 9, 186, i % 2 ? B : C, false);
          });
        }
        for (const a of [103, 97, 92, 86, 83]) {
          circ('#101326', 0, 0, a, a, 6);
          circ('#725566', 0, 0, a, a, 3);
          circ('#ae776d', 0, 0, a - 1, a - 1, 0.85);
        }
        for (let i = 0; i < 44; i++)
          local(
            0,
            0,
            () => {
              line('#130e27', 1.3, 0, -103, 0, -84);
              poly('#241a3c', 0, -93, 5, -99, 10, -92, 5, -87);
              circ('#ce865f', 5, -93, 1.6);
            },
            1,
            1,
            (i * TAU) / 44,
          );
        rosette(0, 0, 80, 16);
        for (let j = 0; j < 16; j++)
          local(
            0,
            0,
            () => {
              const c = ['#ffaf3d', '#ea275d', '#0fffbf', '#5782ff'][j % 4];
              path(ink, 'M0 -71 Q-18 -62 0 -19 Q18 -62 0 -71Z');
              path(grad(0, -68, 0, -21, c, '#8e307d', c), 'M0 -69 Q-14 -59 0 -22 Q14 -59 0 -69Z');
              line('#221331', 1.5, 0, -68, 0, -23);
              for (let i = 0; i < 3; i++) {
                const z = -60 + 11 * i;
                poly('#20122e', 0, z - 6, 5, z, 0, z + 7, -5, z);
                poly(i % 2 ? A : c, 0, z - 4, 3, z, 0, z + 4, -3, z);
              }
              if ([10, 12, 14, 15, 2].includes(j)) {
                poly('#163653', -5, -56, 2, -61, 5, -55, 2, -47, -3, -43);
                line('#f4cca4', 0.85, -5, -56, 2, -61, 5, -55);
              }
            },
            1,
            1,
            (j * TAU) / 16,
          );
        fracture(-63, -71, 112, 0.24);
        fracture(-10, -94, 77, 0.53);
        fracture(-80, 58, 98, 0.32);
        texture(-122, -108, 202, 220, 330);
        pen.ctx.restore();
        path('#100e24', edge, 4);
        path('#da9174', edge, 1);
        for (const [u, v] of [
          [17, -91],
          [-40, 65],
          [-78, 116],
          [-90, 156],
          [-46, 79],
        ]) {
          poly('#534356', u, v, u + 13, v + 1, u + 11, v + 6, u - 2, v + 9);
          line('#d59686', 1, u, v, u + 13, v + 1);
        }
        // Lead strips protrude beyond the broken panes.
        path(
          '#372645',
          'M38 -60 Q58 -47 62 -34 M5 1 L15 4 L21 1 M-37 47 L-26 56 L-17 53 M-12 21 L-8 29 L-6 28',
          3,
        );
        line('#fdb473', 1.2, 38, -60, 54, -50, 61, -39);
        poly('#f63875', 34, -59, 51, -51, 38, -42);
        poly('#55eddf', -26, 32, -13, 28, -19, 42);
        poly('#b42260', 3, -4, 14, 2, 7, 3);
        poly('#496599', -38, 43, -30, 42, -25, 55);
        path('#f7ab72', 'M-40 48 L-27 56 M33 -52 L44 -60 L51 -53 M0 4 L10 3', 1.2);
        for (let i = 0; i < 16; i++) {
          const a = r(-108, -83),
            b = r(85, 170);
          block('#74596c', a, b, r(4, 11), 3);
          line('#b78172', 0.85, a, b, a + 5, b);
        }
        line('#dbbd91', 1, -26, 32, -13, 28, -19, 42);
        creeper(-74, -79, 24, 61, 12);
        creeper(-64, 74, 14, 48, 8);
        creeper(-95, 144, 14, 56, 7);
        halo(-32, -22, 91, 105, '#ff496a', 0.14);
      },
      scale,
    );
  }

  function ruins() {
    // Fractured shoulders and imposts carry the surviving ribs.
    for (const s of [-1, 1]) {
      const u = X + s * R,
        z = Y - 95 + (s > 0 ? 29 : -25);
      local(
        u,
        z,
        () => {
          if (s === 1) {
            path(
              '#171728',
              'M-30 -92 L-9 -99 L-4 -87 L13 -92 L17 -80 L26 -87 L30 13 L3 28 Q3 -52 -30 -92Z',
            );
            path('#46364d', 'M-28 -92 L-10 -98 L-4 -85 L13 -91 L17 -79 L23 -85 L24 -56 L-4 -50Z');
            line('#ea9476', 1, -30, -92, -10, -98, -4, -85, 13, -91, 17, -79);
            fracture(-9, -94, 38, 0.06);
            creeper(-12, -92, 16, 56, 8);
          }
          for (let j = 0; j < 4; j++) {
            const a = 12 + j * 2;
            block(j % 2 ? '#554157' : '#27213a', -a, 13 - j * 4, a * 2, 4);
            block('#c28876', -a, 13 - j * 4, a * 2, 0.72);
          }
          creeper(0, 0, 16, 65, 8);
          fracture(0, 22, 45, 0.03);
        },
        s,
        1,
      );
      const d = R * 1.7,
        v = z - 59;
      creeper(X + s * d, v, 22, 54, 10);
      creeper(X + s * (R * 2.4), v - 53, 24, 92, 17);
    }
  }
  return { roseRuin, pier, ruins, vault, organ };
}
