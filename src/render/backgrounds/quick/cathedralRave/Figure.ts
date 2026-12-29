import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
export function createFigure(brush: ReturnType<typeof createBrush>) {
  const { path, line, circ, ink, mix, local, poly, sin, A, grad, label, plate, vert } = brush;

  // Heads face right. Mirroring the whole pose keeps the gaze on the opponent.
  // People in profile share a skeleton. Hair, clothing and stance belong to each role.
  const midnight = '#10132b',
    cream = '#ffca92';

  const wardrobe = {
    solo: ['#672741', '#c05948', '#ffbd5b', '#9c524b', '#2d1f39'],
    ace: ['#233962', '#5494ac', '#8cf5ec', '#aa614d', '#232940'],
    star: ['#123544', '#20616a', '#76c9be', '#da8760', '#452b32'],
    athlete: ['#41305a', '#f58052', '#ffcb93', '#ad5d54', '#23182d'],
    dancer: ['#1b475a', '#388789', '#7bffe1', '#ba6964', '#241638'],
    lens: ['#582454', '#9c4870', '#ffb18e', '#925951', '#211632'],
    friend: ['#624327', '#ce6c38', '#ffc786', '#d4866a', '#43213b'],
    visitor: ['#263057', '#425192', '#b9acff', '#895049', '#191535'],
    artist: ['#43314a', '#ad5843', '#efa15d', '#a35440', '#291e32'],
  };

  // The face stays exposed. A socket at the temple connects the eye and collar implants.
  function interfacePort(role: keyof typeof wardrobe) {
    const c = wardrobe[role][2];
    path('#322642', 'M-10 -4 L-5 -6 L-2 -3 L-3 3 L0 7 L-3 12 L-8 9 Z');
    line('#9a8b99', 2, -8, 2, -4, 7, -4, 11);
    circ(ink, -6, -1, 3.9);
    circ('#a5a1ab', -6, -1, 3.2);
    circ('#16182e', -6, -1, 2.3);
    circ(c, -6, -1, 1.22);
    line(c, 1, -2, -1, 1, 1.6, 4, 1.6);
    line(c, 1, -7, 4, -3, 8, -3, 11);
    if (role !== 'lens' && role !== 'star') circleOptic(c);
  }

  function circleOptic(c: string) {
    circ('#26142a', 5, -0.5, 1.57);
    circ(c, 5, -0.5, 0.9);
    line(c, 0.9, 6, -3.6, 3, -4.4, 1, -3);
  }

  // Blend a two-link solution with the authored elbow pose. The latter keeps the
  // elbow on the intended side as the hand passes across the chest.
  function armBend(x: number, y: number, a: number, b: number, u: number, v: number) {
    const dx = u - x,
      dy = v - y,
      length = Math.max(1, Math.hypot(dx, dy));
    const mx = (x + u) / 2,
      my = (y + v) / 2;
    const pole = ((b - my) * dx - (a - mx) * dy) / length;
    const bend = Math.tanh(pole / 6) * Math.sqrt(Math.max(0, 21 * 21 - (length * length) / 4));
    return [mix(a, mx - (dy * bend) / length, 0.54), mix(b, my + (dx * bend) / length, 0.54)];
  }

  function artificialArm(
    x: number,
    y: number,
    a: number,
    b: number,
    u: number,
    v: number,
    role: keyof typeof wardrobe,
  ) {
    [a, b] = armBend(x, y, a, b, u, v);
    const [, paint, trim, skin] = wardrobe[role];
    const segment = (x0: number, y0: number, x1: number, y1: number, radius: number) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      local(
        x0,
        y0,
        () => {
          line(ink, radius * 2 + 2, 0, 0, len, 0);
          poly(
            paint,
            2,
            -radius,
            len - 3,
            -radius * 0.6,
            len,
            0,
            len - 4,
            radius * 0.61,
            3,
            radius,
          );
          poly('#b6a1a1', 3, -radius, 0.51 * len, -radius * 0.82, 0.75 * len, -1, 4, -1);
          line(trim, 1.2, 3, radius * 0.55, len - 2, radius * 0.2);
          line(ink, 1.5, len * 0.47, -radius, len * 0.4, radius * 0.8);
        },
        1,
        1,
        Math.atan2(y1 - y0, x1 - x0),
      );
    };
    segment(x, y, a, b, 4.9);
    segment(a, b, u, v, 3.6);
    for (const [px, py] of [
      [x, y],
      [a, b],
    ]) {
      circ(ink, px, py, 5);
      circ('#968da2', px, py, 4);
      circ('#272540', px, py, 3);
      circ(trim, px, py, 1.55);
    }
    circ(ink, u, v, 3.8);
    circ(skin, u + 0.6, v - 0.4, 3);
  }

  function profile(role: keyof typeof wardrobe, t: number) {
    const [, bright, trim, skin, hair] = wardrobe[role];
    const blink = sin(t * 1.83 + skin.charCodeAt(3)) > 0.981;
    if (role === 'dancer')
      local(
        -7,
        -6,
        () => {
          path(hair, 'M0 0 Q-13 -13 -18 4 T-32 19 Q-11 24 -9 10 T0 4Z');
          path('#a6446a', 'M-2 0 Q-13 -9 -17 5 T-28 18 Q-16 17 -13 7 T-2 0');
          path(trim, 'M-2 -1 Q-12 -11 -17 3', 1.2);
          circ(bright, -1, 0, 3);
        },
        1,
        1,
        0.29 * sin(t * 5),
      );
    if (role === 'lens')
      for (const j of [-3, 4]) {
        for (let i = 0; i < 8; i++) {
          const u = j - 6 - i * 0.65 + 1.6 * sin(i * 0.45 + t);
          circ(hair, u, 3 + i * 3.4, 2.9);
          line(i % 3 ? '#7b4159' : A, 1, u - 2, 2 + i * 3.4, u, 4 + i * 3.4);
        }
      }
    const angular = role === 'athlete' || role === 'visitor' || role === 'friend';
    const round = role === 'star' || role === 'lens';
    path(
      grad(-7, 1, 10, -3, '#562e44', skin, role === 'visitor' ? '#d59076' : '#f3ab7c'),
      angular
        ? 'M-8 0 Q-10 -12 2 -12 L9 -7 L8 -2 L12 2 L9 3 L8 10 L3 10 L2 14 L-6 14Z'
        : round
          ? 'M-8 0 Q-10 -11 1 -11 Q10 -10 8 -1 L10 1 L9 2 Q10 8 1 9 L1 13 L-6 13Z'
          : 'M-7 0 Q-10 -11 1 -11 Q9 -10 8 -2 L10.2 1.6 L8 2.4 Q8 10 2 8 L1 14 L-6 13 L-5 5Z',
    );
    path('#58283a', 'M-6 0 L3 8 L1 8 L0 11 L-5 10Z');
    path('#fca780', 'M3 -9 Q9 -8 8 -2 L10 1.5 L8 2 M7 5 L6 7 L3 7', 1);
    line('#34132a', angular ? 1.8 : 1.1, 2, round ? -4 : -3.3, 6.6, angular ? -2 : -3.5);
    if (blink) path(ink, 'M2 -1 Q4 1 6 -1', 1.15);
    else {
      line(ink, 1.3, 2, -1, 6, -1);
      circ(ink, 5.4, -0.3, 1);
      circ(cream, 5.9, -0.6, 0.38);
    }
    line('#e87d72', 1.4, 1, 1, 3, 1);
    path('#641d34', round ? 'M2 3 Q5 7 8 3' : 'M4 3 Q5 4 7.6 3.6', 1.2);
    path(hair, 'M-8 7 Q-17 -5 -8 -11 Q-2 -16 8 -11 L11 -6 L5 -8 L7 -5 Q-2 -4 -3 2 L-6 3Z');
    path('#75405b', 'M-10 -3 Q-8 -14 5 -10 Q-6 -9 -10 -3');
    path(trim, 'M-11 1 Q-15 -11 0 -12', 1.15);
    circ(skin, -4, 1, 2.2, 2.7);
    circ(trim, -4, 4, 1.2);
    if (role === 'solo') {
      path(
        '#3b203b',
        'M-12 0 Q-10 -10 -3 -12 L-9 -18 L2 -15 L-1 -22 L12 -15 L16 -9 L8 -6 L2 -10 L-3 -8 L-8 -3Z',
      );
      path('#e98e57', 'M-7 -10 L-3 -13 L-6 -16 L4 -13 L2 -19 L13 -12 L8 -9 L1 -12Z');
      line(cream, 1.25, 4, -18, 11, -14, 14, -10);
      path('#763741', 'M0 5 L4 8 L8 6 L6 11 L2 10Z');
    }
    if (role === 'star') {
      for (const j of [-1, 1]) {
        circ('#321f2a', 7 * j, -12, 6);
        circ('#864534', 7 * j, -14, 4.5);
        line('#df9359', 1.1, 7 * j - 3, -15, 7 * j, -17, 7 * j + 3, -16);
      }
      path('#894330', 'M-10 -5 Q-6 -16 6 -11 L12 -6 L6 -7 L3 -5 L-1 -7 L-3 -3Z');
      path('#f39c62', 'M-7 -9 Q-2 -14 5 -10', 1.45);
      path('#461d34', 'M2 4 Q4 8 7 4 Z');
    }
    if (role === 'ace') {
      path(
        '#adc7cc',
        'M-10 -6 L-13 -16 L-7 -13 L-6 -19 L1 -15 L9 -17 L12 -10 L4 -6 L6 -11 L-3 -7Z',
      );
      line('#fce9c0', 1, -5, -16, 0, -13, 7, -15);
    }
    interfacePort(role);

    if (role === 'athlete') {
      path('#421e32', 'M-2 2 L4 6 L9 5 L8 11 L3 12 L-2 8Z');
      line('#ca815c', 1, 3, 7, 7, 7);
      path('#c84835', 'M-11 -3 Q-11 -19 3 -14 Q9 -14 9 -7 L19 -5 L8 -4 L-6 -6Z');
      line(cream, 1.1, -11, -4, -1, -6, 19, -5);
      label('7', 2, -8, 6, cream);
    } else if (role === 'lens') {
      circ('#451e3a', 5, -1, 4.2);
      circ('#9a587c', 5, -1, 3.1);
      line('#ffd091', 1, 4, -3, 6, -3);
      for (let j = 0; j < 4; j++) circ(hair, j * 4 - 7, -11, 4);
      line('#de7986', 1, -10, -10, -5, -14, 2, -13);
    } else if (role === 'friend') {
      path('#713444', 'M-2 0 L3 5 L9 5 L8 11 L2 12 L-3 7Z');
      path('#9a463e', 'M-13 2 Q-15 -15 0 -15 Q10 -16 10 -6 Q0 -10 -13 2Z');
      line('#ffaf76', 3, -11, -1, -4, -6, 8, -8);
    } else if (role === 'visitor') {
      path('#8b77ac', 'M-12 -1 L-14 -12 L-4 -18 L8 -16 L14 -9 L4 -10 L-3 -6Z');
      line('#ddd2cd', 1.5, -11, -11, -4, -16, 6, -15);
      poly(ink, -5, -2, 10, -4, 8, 1, 1, 2);
      line('#65dbe5', 1.5, 0, -1, 9, -2);
    } else if (role === 'artist') {
      for (let i = 0; i < 6; i++) circ('#592f41', -10 + i * 3.7, -9 - 5 * sin(i * 0.68), 5);
      path('#bd6245', 'M-14 -6 Q-9 -19 10 -12 L11 -8 Q-2 -12 -14 -2Z');
      path('#222339', 'M0 2 L10 0 L9 8 L3 10Z');
      circ('#be8f79', 4, 5, 2.4);
      line(A, 1.3, -10, -10, -2, -13, 7, -11);
    }
  }

  function coat(role: keyof typeof wardrobe) {
    const [base, bright, trim] = wardrobe[role];
    path(
      ink,
      'M-16 -23 Q-21 -38 -8 -38 L5 -38 Q13 -36 14 -24 L11 -8 L14 -1 L-14 1 L-16 -7 L-13 -13Z',
    );
    path(
      base,
      'M-13 -22 Q-18 -37 -7 -37 L5 -36 Q13 -33 12 -23 L9 -9 L12 -2 L-12 -1 L-14 -7 L-11 -15Z',
    );
    path(bright, 'M-15 -23 L-14 -32 L-8 -38 L4 -36 L11 -30 L12 -24 L1 -28Z');
    path(midnight, 'M-13 -11 L5 -17 L-2 -10 L6 -9 L-12 -4Z');
    path(trim, 'M-13 -32 L-9 -36 L-2 -36 M-12 -3 L11 -4', 1.3);
    line(trim, 0.9, 5, -32, 7, -6);
    if (role === 'artist') {
      path('#995745', 'M-17 -32 Q-26 -45 -6 -40 L9 -33 L-1 -27Z');
      path('#31314b', 'M-13 -21 L10 -25 L12 -2 L-13 -1Z');
      line(trim, 2, -10, -31, 5, -12);
      plate('#96504b', -9, -14, 12, 8, 2);
    } else if (role === 'star') {
      path(bright, 'M-12 -17 L10 -17 L14 0 L-14 0Z');
      line(trim, 1.5, -13, -2, 13, -2);
      path('#408786', 'M-17 -34 L9 -37 L12 -31 L-8 -27 L-20 -17Z');
    } else if (role === 'solo') {
      path('#772f34', 'M-16 -23 L-10 -33 L10 -33 L15 -18 L9 -6 L-12 -6Z');
      line(trim, 2, -11, -25, -1, -18, 11, -26);
      line(bright, 2, -11, -20, -1, -13, 11, -21);
    } else if (role === 'dancer') {
      path('#1c2443', 'M-18 -26 L-10 -36 L0 -26 L11 -36 L16 -25 L8 -21 L10 -8 L-13 -8Z');
      line(trim, 1.7, -12, -30, -1, -21, 10, -31);
      line(bright, 4, -15, -6, 12, -6);
    } else if (role === 'ace') {
      path('#45678c', 'M-17 -27 L-19 -41 L4 -38 L13 -29 L-6 -26Z');
      line(trim, 2, -16, -38, -5, -34, 6, -35);
      line('#72a6c2', 3, -11, -8, 8, -23);
    } else if (role === 'visitor' || role === 'lens') {
      path(bright, 'M-12 -31 L-19 -41 Q-14 -44 4 -39 L9 -35 L-2 -31Z');
      line(trim, 1.5, -18, -41, -10, -41, 3, -38);
      line(ink, 3, -9, -32, 10, -10);
    } else {
      poly(base, -11, -39, 6, -36, 8, -41, 10, -34, -6, -32);
      label(role === 'athlete' ? '07' : '★', 0, -24, 6, trim);
    }
  }

  function limb(
    x: number,
    y: number,
    elbow: number,
    ey: number,
    u: number,
    v: number,
    role: keyof typeof wardrobe,
  ) {
    const [base, bright, trim, skin] = wardrobe[role];
    [elbow, ey] = armBend(x, y, elbow, ey, u, v);
    line(ink, 10, x, y, elbow, ey);
    line(ink, 9, elbow, ey, u, v);
    line(vert(y - 4, ey + 5, bright, base), 8.5, x, y, elbow, ey);
    line(grad(elbow, ey, u, v, base, bright), 6.8, elbow, ey, u, v);
    line(trim, 1.05, x - 1, y - 3, elbow - 1, ey - 3, u, v - 2);
    circ(bright, elbow, ey, 3.8);
    line('#060c252e', 2.2, elbow, ey + 2, u, v + 2);
    circ(ink, u, v, 4.2);
    circ(skin, u + 0.4, v - 0.6, 3.3);
    line(cream, 1, u - 2, v - 2, u + 1, v - 3);
  }

  // Bend the knee about a planted shoe as the hips move over it.
  function leg(
    x: number,
    y: number,
    u: number,
    v: number,
    side: number,
    col: string,
    prosthetic = false,
  ) {
    const dx = u - x,
      dy = v - y,
      len = Math.hypot(dx, dy);
    const bend = side * Math.sqrt(Math.max(0, 25 * 25 - (len * len) / 4));
    const a = (x + u) * 0.5 + (bend * dy) / len,
      b = (y + v) * 0.5 - (bend * dx) / len;
    if (prosthetic) {
      joint(x, y, a, b, col, 10);
      joint(a, b, u, v, col, 7);
      line('#a0c4dd', 2, a + 2, b + 3, u + 2, v - 3);
    } else {
      line(ink, 14, x, y, a, b);
      line(ink, 12, a, b, u, v);
      line('#302544', 11, x, y, a, b);
      line('#221d39', 9, a, b, u, v);
      line(col, 1.15, x - 5, y, a - 5, b, u - 4, v);
      line('#634b63', 1.8, a - 2, b - 2, a + 3, b - 1);
    }
    poly('#16152b', u - 6, v - 3, u + 4, v - 3, u + 11, v + 3, u + 11, v + 6, u - 6, v + 6);
    line('#c58c87', 2, u - 5, v + 5, u + 11, v + 5);
    line(col, 2, u - 1, v, u + 4, v + 2);
  }

  function stance(role: keyof typeof wardrobe, x: number, y: number, left: number, right: number) {
    const trim = wardrobe[role][2];
    leg(x + 5, y - 2, right, -6, 1, trim);
    leg(x - 5, y - 2, left, -6, -0.65, trim, ['dancer', 'star', 'ace', 'solo'].includes(role));
  }

  function torso(role: keyof typeof wardrobe, t: number, lean = 0) {
    local(0, -49, () => profile(role, t), 1.12, 1.1, lean);
    coat(role);
  }

  function joint(x: number, y: number, u: number, v: number, col: string, width = 6) {
    line(ink, width + 3, x, y, u, v);
    line('#5c536c', width, x, y, u, v);
    line(col, width * 0.24, x - 1, y - 1, u - 1, v - 1);
    circ(ink, u, v, width * 0.72);
    circ('#625973', u, v, width * 0.46);
    circ(col, u, v, width * 0.19);
  }

  function shell(x: number, y: number, width: number, height: number, paint: string, edge: string) {
    plate(ink, x - 1.6, y - 1.6, width + 3.2, height + 3.2, 5);
    plate(paint, x, y, width, height, 4);
    plate('#16132a66', x + 1, y + height * 0.68, width - 2, height * 0.32, 3);
    line(edge, 1.4, x + 1, y + 5, x + 3, y + 1, x + width - 4, y + 1);
  }
  return { cream, shell, leg, wardrobe, limb, torso, artificialArm, profile, coat, joint, stance };
}
