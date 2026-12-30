import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createFigure } from '@/render/backgrounds/quick/cathedralRave/Figure';
export function createRally(
  brush: ReturnType<typeof createBrush>,
  figure: ReturnType<typeof createFigure>,
) {
  const {
    tableClock,
    mix,
    sin,
    PI,
    gesture,
    abs,
    circ,
    local,
    cos,
    line,
    ink,
    B,
    block,
    poly,
    label,
    alpha,
  } = brush;
  const { leg, wardrobe, limb, torso, artificialArm, cream } = figure;

  // Each entry gives the contact time, height and arc of the outgoing shot.
  const rallies = [
    [
      [0.65, 79, 20],
      [1.7, 83, 24],
      [2.86, 90, 17],
      [3.78, 81, 32],
      [5.16, 101, 15],
      [6, 80, 0],
    ],
    [
      [0.65, 79, 17],
      [1.55, 77, 24],
      [2.3, 70, 19],
      [3.08, 80, 25],
      [4.2, 93, 21],
      [5.23, 86, 14],
      [6, 76, 0],
    ],
    [
      [0.65, 79, 22],
      [1.67, 87, 16],
      [2.48, 78, 33],
      [3.77, 103, 15],
      [4.4, 77, 14],
      [4.99, 76, 17],
      [5.52, 79, 14],
      [6, 75, 0],
    ],
  ];

  function tablePlay(t: number) {
    const clock = tableClock(t),
      round = Math.floor(clock / 8),
      age = clock % 8;
    const shots = rallies[round],
      last = shots.length - 1;
    const loser = round === 1 ? -1 : 1;
    const sideAt = (i: number) => ((last - i) % 2 ? -loser : loser);
    let i = 0;
    while (i < last - 1 && age >= shots[i + 1][0]) i++;
    const [start, height, arc] = shots[i],
      [end, target] = shots[i + 1];
    const f = (age - start) / (end - start),
      side = sideAt(i);
    const bounce = 0.73;
    const d = f < bounce ? f / bounce : (f - bounce) / (1 - bounce);
    const short = round === 1 && i === 2;
    const from = short ? 54 : 68,
      to = round === 1 && i === 1 ? 54 : 68;
    const x = side * mix(from, -to, f);
    const y =
      f < bounce
        ? mix(-height, -54, d) - 4 * arc * d * (1 - d)
        : mix(-54, -target, d) - 16 * d * (1 - d);
    const clap = age > 6.22 ? sin(((age - 6.22) * PI) / 1.78) : 0;
    return {
      shots,
      age,
      round,
      loser,
      sideAt,
      clap,
      side,
      f,
      x,
      y,
      start,
      from,
      height,
      lob: gesture(age, shots[round === 2 ? 2 : 3][0], shots[round === 2 ? 3 : 4][0], 0.42),
      track:
        age < 6
          ? side * Math.min(1, 1 - 2 * f)
          : loser * (1 - gesture(age, 6, 9, 0.42)) - gesture(age, 7.53, 9, 0.47),
    };
  }

  function rallyPlayer(t: number, side: number, play: ReturnType<typeof tablePlay>) {
    const { shots, age, loser, sideAt, clap } = play;
    const blue = side < 0,
      role = blue ? 'ace' : 'athlete',
      lost = loser === side;
    let load = 0,
      strike = 0,
      finish = 0,
      reach = 0,
      high = 0,
      miss = 0;
    for (let i = 0; i < shots.length; i++) {
      if (sideAt(i) !== side) continue;
      const [at, height] = shots[i],
        dt = age - at;
      if (dt < -0.46 || dt > 0.48) continue;
      const pulse = (center: number, width: number) => Math.max(0, 1 - abs(dt - center) / width);
      const swing = sin((PI / 2) * pulse(0, 0.22)) ** 2;
      load += sin((PI / 2) * pulse(-0.2, 0.2)) ** 2;
      finish += sin((PI / 2) * pulse(0.16, 0.16)) ** 2;
      if (i === shots.length - 1) {
        miss = sin((PI / 2) * pulse(0.1, 0.35)) ** 2;
      } else {
        strike += swing;
        high += (height - 80) * swing;
      }
      reach += sin((PI / 2) * pulse(0, 0.42)) ** 2;
    }
    // All three serves start on the left. Prepare the toss before the score changes.
    const serve = blue ? Math.max(gesture(age, -0.3, 0.57, 0.29), gesture(age, 7.56, 8.4, 0.4)) : 0;
    const smash = play.round === 0 && blue ? gesture(age, 4.7, 5.48, 0.27) : 0;
    const stretch = play.round === 1 && blue ? gesture(age, 1.84, 2.77, 0.34) : 0;
    const backhand = play.round === 2 && blue ? gesture(age, 4.13, 4.76, 0.21) : 0;
    const jump = smash * 13 * Math.max(0, 1 - ((age - 5.16) / 0.24) ** 2);
    const bounce = clap * abs(sin((age - 6.2) * 6));
    const lift = lost ? 0 : clap,
      shrug = lost ? clap : 0;
    const hop = jump + (!lost && play.round === 2 ? bounce * 9 : 0);
    const hip = 6 * reach - 5 * load + 3 * finish - 4 * shrug + 10 * stretch - 4 * backhand;
    const y =
      -44 +
      5 * load +
      5 * miss -
      2 * lift +
      2.5 * sin(t * 6 + side) * (1 - reach) +
      8 * stretch +
      4 * backhand -
      hop;
    const step = sin(PI * reach);
    circ('#09091b9c', hip, 0, 26 - hop * 0.4, 4);
    leg(hip + 5, y - 2, 17 + 10 * reach + 13 * stretch, -6 - 4 * step - hop, 1, wardrobe[role][2]);
    leg(
      hip - 5,
      y - 2,
      -18 + 6 * stretch + 4 * reach,
      -6 - hop - 4 * finish,
      -0.65,
      wardrobe[role][2],
      blue,
    );
    local(hip, y, () => {
      const angle =
        0.16 -
        0.78 * load +
        0.29 * strike +
        0.83 * finish +
        0.86 * shrug +
        0.78 * stretch -
        0.8 * backhand +
        0.6 * smash * finish;
      // Solve the wrist from the racket centre so that every stroke meets the ball.
      const armX = mix(
        22 - 13 * load + 10 * finish + 9 * miss,
        42 + 14 * stretch - hip - 14 * sin(angle),
        strike,
      );
      const armY =
        mix(
          -15 -
            9 * load -
            19 * finish +
            12 * shrug +
            7 * miss -
            24 * smash * load +
            21 * smash * finish -
            27 * lift * (play.round === 2 ? 1 : 0) -
            13 * backhand,
          -80 - y + 14 * cos(angle),
          strike,
        ) - high;
      const lean =
        0.13 +
        0.17 * reach -
        0.2 * load +
        0.14 * miss +
        0.26 * shrug +
        0.105 * stretch -
        0.23 * smash * load -
        0.25 * lift;
      const cap = lost && !blue ? gesture(age, 6.42, 7.86) : 0;
      limb(
        4,
        -29,
        -14 - 6 * reach + 29 * serve + 16 * cap,
        -13 - 20 * lift - 25 * cap,
        mix(-26 - 7 * reach + lift * 9, 33, serve) + 58 * cap,
        -18 -
          40 * lift -
          13 * shrug -
          25 * cap -
          17 * serve * sin(age * PI * 2) -
          9 * bounce * lift,
        role,
      );
      local(
        0,
        0,
        () =>
          torso(
            role,
            t,
            -lean + 0.4 * shrug - 0.38 * play.lob - 0.17 * serve + 0.13 * lift * sin(age * 12),
          ),
        1,
        1,
        lean,
      );
      const swingArm = blue ? artificialArm : limb;
      swingArm(
        -2 + lean * 23,
        -29,
        11 - 12 * load + 8 * strike + 11 * stretch - 14 * backhand,
        -8 - high * 0.57 - 7 * finish - 24 * smash * load - 18 * backhand - 12 * lift,
        armX,
        armY,
        role,
      );
      local(
        armX,
        armY,
        () => {
          line('#f3b583', 3, 0, 2, 0, -11);
          circ(ink, 0, -14, 7, 9);
          circ(blue ? '#309cb5' : '#d94951', 0, -14, 5.7, 7.6);
          line(blue ? B : cream, 1, -4, -17, 0, -20);
        },
        1,
        1,
        angle,
      );
    });
  }

  function game(t: number, play: ReturnType<typeof tablePlay>) {
    const { age, round, side, x, y, start, loser, shots, from, height } = play;
    for (const j of [-1, 1]) {
      local(j * 118, 0, () => rallyPlayer(t, j, play), -j, 1);
      const side = j;
      line(ink, 6, side * 54, -41, side * 54, -3);
      line('#9d657c', 1.5, side * 55, -41, side * 55, -3);
      line('#211e39', 5, side * 54, -5, side * 15, -40);
    }
    block(ink, -76, -46, 152, 8);
    poly('#265071', -76, -46, -62, -59, 62, -59, 76, -46);
    line('#cbabac', 1.4, -76, -46, -62, -59, 62, -59, 76, -46, -76, -46);
    line('#9aafbe', 0.9, -68, -53, 68, -53);
    block(ink, -2, -66, 4, 20);
    block('#ffcf95', -1, -65, 2, 19);
    label('PRISM', 0, -39, 7, '#cf8e78');
    if (age < shots[0][0]) {
      const u = age / shots[0][0];
      circ('#ffd18c', side * (84 - 16 * u), -65 - 14 * u - 108 * u * (1 - u), 3.3);
    } else if (age < 6) {
      line('#f8956e99', 3, x + side * 8, y, x, y);
      circ('#ffebac', x, y, 3.3);
      const flash = (age - start) / 0.14;
      if (flash < 1)
        alpha(1 - flash, () => {
          for (const j of [-1, 0, 1])
            line(
              '#ffbb78',
              1.8,
              side * from,
              -height,
              side * (from - 7 - 11 * flash),
              -height + j * (5 + 8 * flash),
            );
        });
    } else if (age < 6.45) {
      const dt = age - 6;
      circ(
        '#ffd18c',
        loser * (68 + 155 * dt),
        -shots[shots.length - 1][1] - 42 * dt + 500 * dt * dt,
        3.1,
      );
    }
    const point = round + (age > 6.22 ? 1 : 0);
    const score = [
      [5, 5],
      [5, 6],
      [6, 6],
      [6, 7],
    ][point];
    for (const j of [-1, 1]) line('#71627c', 3, 22 * j, -40, 22 * j, -33);
    block(ink, -31, -35, 62, 18);
    for (let j = 0; j < 2; j++)
      label('0' + score[1 - j], j * 30 - 15, -21, 14, j === 0 ? B : cream, 'center', 'monospace');
  }
  return { tablePlay, game };
}
