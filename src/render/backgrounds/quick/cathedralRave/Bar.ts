import { createFigure } from '@/render/backgrounds/quick/cathedralRave/Figure';
import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
export function createBar(
  figure: ReturnType<typeof createFigure>,
  brush: ReturnType<typeof createBrush>,
) {
  const { shell, cream, wardrobe, limb, profile, coat, joint } = figure;
  const {
    plate,
    block,
    A,
    circ,
    line,
    C,
    sin,
    abs,
    ink,
    B,
    local,
    poly,
    gesture,
    P,
    PI,
    TAU,
    cos,
  } = brush;

  function barUnit() {
    shell(-12, -10, 24, 19, '#c06242', '#ffcf80');
    plate('#09172d', -5, -6, 19, 10, 5);
    for (const j of [0, 7]) block(A, j, -3, 2, 5);
    circ('#281e34', -9, 1, 4.5);
    circ(A, -9, 1, 2.6, 2.6, 1.4);
    line('#544259', 2, -6, -9, -6, -15);
    circ(C, -6, -16, 2);
  }

  function waiter(t: number, greeting: number) {
    const nod = sin(t * 4) + abs(greeting) * 2 * sin(t * 9);
    circ('#080b23', 0, -1, 22, 4);
    for (const x of [-10, 10]) {
      circ(ink, x, -5, 6);
      circ('#83425c', x, -5, 3);
    }
    shell(-17, -18, 34, 11, '#823747', '#ef9d85');
    block(B, -10, -11, 7, 1.6);
    block(C, 5, -11, 4, 1.6);
    line('#73627d', 5, 0, -18, 0, -39);
    local(greeting * 3, -29 + nod, () => {
      shell(-11, -7, 22, 15, '#527597', '#96e2e8');
      plate(ink, -8, -4, 16, 9, 3);
      for (const x of [-4, 3]) {
        if (abs(greeting) > 0.6) line('#7dffec', 1.6, x - 1, 1, x + 1, -1, x + 3, 1);
        else block('#7dffec', x, -2, 2, 4);
      }
    });
    plate(ink, -21, -45, 42, 6, 3);
    block(A, -19, -44, 38, 1.4);
    for (const j of [-12, 0, 12]) {
      poly('#3a2245', j - 5, -58, j + 5, -58, j + 4, -45, j - 4, -45);
      block(j === 0 ? B : C, j - 3, -54, 6, 7);
      line(cream, 1, j - 4, -57, j + 4, -57);
      line('#eebe79', 1, j, -51, j + 1, -62, j + 4, -63);
    }
  }

  function stairFriends(t: number) {
    const clock = t % 12;
    for (const side of [-1, 1]) {
      const role = side < 0 ? 'star' : 'visitor';
      const age = (clock + (side < 0 ? 0 : 6)) % 12;
      const talk = gesture(age, 0.2, 4.7);
      const sip = gesture(age, 6.6, 8.9, 0.72);
      const nod = gesture(age, 9, 10.8) * sin(age * 8);
      const motion = talk * sin(age * 5);
      const lean = 0.06 + 0.12 * talk + 0.04 * motion - 0.09 * sip;
      // Match the six-unit tread and seven-unit rise used by balcony().
      const step = (P ? 14 : 8) + (side > 0 ? 4 : 0);
      const seat = -222 + 6 * step + side * 2;
      local(
        seat,
        -7 * step - 2.5,
        () => {
          circ('#09071ccd', 0, 5, 12, 2.4);
          for (const j of [-1, 1]) {
            const knee = 24 + 4 * j;
            const heel = (12 + side * 2) / 0.45 + 4 * j;
            line(ink, 12, 0, 0, knee, -2, heel, 30);
            line(j < 0 ? '#42314d' : '#29223d', 9, 0, 0, knee, -2, heel, 30);
            line('#806275', 1.6, 4, -4, knee + 3, -6, heel + 4, 26);
            plate(ink, heel - 5, 28, 15, 8, 2);
            line(wardrobe[role][2], 1.7, heel - 4, 36, heel + 9, 36);
          }
          limb(6, -28, 20, -11, 28 + 7 * talk, -3 - 21 * talk + 7 * motion, role);
          local(
            0,
            0,
            () => {
              local(
                0,
                -48,
                () => {
                  profile(role, t);
                  if (talk > 0.3) circ('#33152a', 6, 4, 1.9, 0.5 + 1.4 * abs(sin(t * 11)));
                },
                1,
                1,
                0.2 * nod - 0.24 * sip - lean,
              );
              coat(role);
              const x = 16 - 2 * sip,
                y = -13 - 28 * sip + 2 * motion;
              limb(-9, -27, -6 + 10 * sip, -6 - 14 * sip, x, y, role);
              local(
                x,
                y,
                () => {
                  poly('#231837', -6, -10, 6, -10, 4, 5, -4, 5);
                  block(side < 0 ? '#f69258' : '#5ee4de', -4, -6, 8, 9);
                  line(cream, 1.8, -5, -9, 5, -9);
                  line('#f4cbc1', 1.1, -3, -5, -3, 1);
                },
                1,
                1,
                -0.65 * sip,
              );
            },
            1,
            1,
            lean,
          );
        },
        -0.45,
        0.45,
      );
    }
  }

  function bartender(t: number) {
    const age = t % 9;
    const flip = Math.max(0, Math.min(1, (age - 0.7) / 1.2));
    const pour = gesture(age, 2.1, 4.3, 0.55);
    const shake = gesture(age, 4.6, 6.9);
    const serve = gesture(age, 7, 8.8, 0.65);
    const beat = shake * sin(17 * t);
    const look = shake + serve - pour - sin(PI * flip);
    shell(-10, -19, 20, 19, '#893e31', A);
    local(
      look * 2,
      -29 + 2 * beat,
      () => {
        barUnit();
        plate('#09172d', -4, -5, 17, 9, 3);
        for (const x of [0, 7]) {
          if (serve > 0.4) line(A, 1.8, x - 2, 0, x, -2, x + 2, 0);
          else block(B, x + look * 2, -3, 2, age % 3 < 0.13 ? 1 : 5);
        }
      },
      1,
      1,
      0.18 * look + 0.08 * beat,
    );
    const bottleX = -21 - 5 * pour,
      bottleY = -32 + 2 * sin(4 * t);
    const glassX = -27 - 10 * pour;
    const shakerX = 22 + 6 * serve + 4 * beat,
      shakerY = -30 - 8 * beat + 22 * serve;
    for (const side of [-1, 1]) {
      const left = side < 0;
      joint(side * 8, -13, side * 20, -8, A, 5);
      joint(side * 20, -8, left ? glassX : shakerX, left ? -6 : shakerY + 9, A, 4);
      joint(side * 8, -10, side * 26, -21, B, 4);
      joint(side * 26, -21, left ? bottleX : shakerX, left ? bottleY : shakerY, B, 4);
    }
    const angle = -0.25 - 2.06 * pour - TAU * flip;
    local(
      bottleX - 6 * sin(PI * flip),
      bottleY - 96 * flip * (1 - flip),
      () => {
        plate('#68c299', -4, -11, 8, 15, 2);
        block('#aac478', -2, -15, 4, 5);
        block(A, -4, -7, 8, 4);
        block(cream, -2, -16, 5, 2);
      },
      1,
      1,
      angle,
    );
    if (pour > 0.85)
      line('#ffd18c', 1.5, bottleX + 15 * sin(angle), bottleY - 15 * cos(angle), glassX, -8);
    plate('#58324c', glassX - 5, -12, 10, 12, 2);
    block(A, glassX - 4, -2, 8, -8 * gesture(age, 2.55, 5.1, 1.05));
    line(cream, 1.3, glassX - 5, -12, glassX + 5, -12);
    local(
      shakerX,
      shakerY,
      () => {
        poly('#ea9881', -6, -9, 6, -9, 4, 7, -4, 7);
        plate('#c2cede', -5, -13, 10, 5, 2);
        block(cream, -6, -9, 12, 2);
        line('#914e58', 2, -4, 3, 4, 3);
      },
      1,
      1,
      0.48 * beat,
    );
  }
  return { bartender, stairFriends, waiter };
}
