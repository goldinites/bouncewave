import { seededRandom } from '@/shared/random';
import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createFigure } from '@/render/backgrounds/quick/cathedralRave/Figure';
import { createBar } from '@/render/backgrounds/quick/cathedralRave/Bar';
import { createRally } from '@/render/backgrounds/quick/cathedralRave/Rally';
import { createHall } from '@/render/backgrounds/quick/cathedralRave/Hall';
export function createGuests(
  brush: ReturnType<typeof createBrush>,
  figure: ReturnType<typeof createFigure>,
  bar: ReturnType<typeof createBar>,
  rally: ReturnType<typeof createRally>,
  hall: ReturnType<typeof createHall>,
) {
  const {
    contacts,
    gesture,
    local,
    sin,
    cos,
    mix,
    circ,
    path,
    line,
    C,
    ink,
    PI,
    abs,
    plate,
    vert,
    block,
    TAU,
    poly,
    halo,
    pen,
    label,
    B,
    A,
    alpha,
    P,
    footprint,
    clubLayout,
    illuminate,
    livePlay,
    beam,
  } = brush;
  const { wardrobe, stance, limb, coat, profile, artificialArm, cream, leg, torso } = figure;
  const { waiter } = bar;
  const { tablePlay, game } = rally;
  const { listeners } = hall;

  function tvSupporters(t: number, play: ReturnType<typeof livePlay>) {
    const { age, hit, f, round } = play;
    const sinceGoal = age - 5.47;
    const save = Math.exp(-(((age - contacts[2] - 0.14) * 5) ** 2));
    const rush = Math.max(0, Math.min(1, (age - 4) * 2, (5.6 - age) * 5));
    const follow =
      (round === 1 ? -1 : 1) * (hit % 2 ? -1 : 1) * (Math.min(f, 1) - 0.5) * (1 - rush);
    // The first cheer lifts the arms. The palms meet briefly before the next serve.
    const cheer = Math.max(0, Math.min(1, sinceGoal * 4, (1.78 - sinceGoal) * 2));
    const clap = round === 1 ? 0 : gesture(sinceGoal, 0.28, 1.26, 0.25);
    for (const j of [-1, 1]) {
      const role = j < 0 ? 'solo' : 'dancer',
        col = wardrobe[role][2];
      local(
        j * 31,
        0,
        () => {
          const gasp = gesture(age, 2.85, 3.98) * (j < 0 ? 1 : 0);
          const signal = gesture(age, 0.18, 1.62) * (j > 0 ? 1 : 0);
          const applause = round === 1 ? gesture(sinceGoal, 0.04, 1.7) : 0;
          const pump = round === 2 ? gesture(sinceGoal, 0, 1.74) * sin(13 * sinceGoal + j) : 0;
          const turn = Math.max(clap, signal, gasp);
          const shift = 4 * follow + 3 * signal - 3 * gasp + 1.6 * sin(t * 2.7 + j) * (1 - clap);
          const lift =
            cheer * 4 +
            save * (j < 0 ? 6 : 2) -
            rush * (j < 0 ? 8 : 4) +
            3 * pump +
            Math.sin(3 * t + j) * (1 - clap);
          stance(role, shift, -47 - lift, -17, 13);
          local(shift, -47 - lift, () => {
            const point = j > 0 ? Math.max(signal, save, rush) : 0.65 * rush;
            const gap = 4 + 9 * (1 + cos(18 * t));
            limb(
              -8,
              -30,
              -24 + 9 * applause,
              -17 - 24 * cheer - 14 * save - 19 * gasp + 5 * pump,
              mix(-25 + 14 * gasp, -gap * 0.5, applause),
              mix(-7 - 53 * cheer - 38 * save - 45 * gasp + 9 * pump, -62, applause),
              role,
            );
            coat(role);
            // Show the backs of the supporters and their faces turning toward one another.
            local(
              0,
              -49,
              () => {
                if (turn > 0.54) profile(role, t);
                else {
                  circ('#824754', 0, 1, 10, 11);
                  path(
                    role === 'solo' ? '#9e4945' : '#261530',
                    'M-11 5 Q-17 -12 -3 -12 L-5 -18 L8 -13 L15 -14 L10 -6 Q13 5 5 7 L1 5 L-6 10Z',
                  );
                  if (j > 0) {
                    path(
                      '#532047',
                      'M-5 -6 Q-21 -12 -20 7 Q-19 19 -28 19 Q-11 23 -12 7 Q-13 -2 -5 -1Z',
                    );
                    line(C, 1.8, -7, -7, -14, -8, -18, -5);
                  }
                  line(col, 1.7, -10, -6, -5, -11, 2, -11);
                  circ(ink, 8, 2, 4);
                  circ(col, 8, 2, 2);
                  line('#af8e87', 2, -4, 9, -3, 14);
                }
              },
              1.07 - 0.18 * sin(PI * turn),
              1.07,
              (-0.16 + j * follow * 0.38 + 0.12 * applause * sin(18 * t)) * (1 - clap),
            );
            const px = mix(
                mix(22 + point * 6 - 12 * gasp + 4 * signal * sin(t * 9), 31 - shift, clap),
                gap * 0.5,
                applause,
              ),
              py = mix(
                mix(-30 - 19 * point - 27 * cheer - 18 * gasp, -65, clap) - 3 * clap,
                -62,
                applause,
              );
            artificialArm(
              8,
              -29,
              24 - 9 * applause,
              -14 - 21 * point - 25 * cheer + 8 * clap - 14 * gasp,
              px,
              py,
              role,
            );
            line(cream, 3, px, py, px, py - 6);
            if (point > 0.4 && cheer === 0) line(cream, 2, px, py, px + 2, py - 10);
          });
        },
        -j,
        1,
      );
    }
  }

  function railFans(
    t: number,
    { age, round, clap, track, lob }: ReturnType<typeof tablePlay>,
    x: number,
    y: number,
    size: number,
  ) {
    local(
      x,
      y,
      () => {
        circ('#07051b99', 0, 1, 87, 7);
        for (const j of [-1, 1]) {
          const role = j < 0 ? 'friend' : 'lens';
          local(
            j * 38,
            0,
            () => {
              const left = j < 0;
              const point = left
                ? gesture(age, round === 1 ? 2.36 : 1.04, round === 1 ? 3.53 : 2.31)
                : 0;
              const gasp = left
                ? 0
                : gesture(age, round === 1 ? 2.1 : 4.85, round === 1 ? 3.23 : 6.17);
              const tense = gesture(age, 4.52, 6.35, 0.46);
              const punch =
                left && round !== 1 ? gesture(age, 6.22, 7.86) * (0.85 + 0.15 * sin(12 * age)) : 0;
              const applaud =
                !left || round === 1 ? gesture(age, 6.3 + (left ? 0 : 0.14), 7.92) : 0;
              const rise = clap * abs(sin(age * 7 + j)) * (round === 2 ? 9 : 3);
              const hip = -j * track * 4;
              const waist = -45 + 7 * tense - 2 * lob - rise;
              leg(hip + 5, waist, 14, -6 - rise, 1, wardrobe[role][2]);
              leg(hip - 5, waist, -13, -6 - rise, 1, wardrobe[role][2]);
              local(
                hip,
                waist,
                () => {
                  torso(role, t, 0.25 + j * track * 0.24 - 0.58 * lob - clap * 0.24 - 0.23 * tense);
                  const gap = 4 + 6 * (1 + cos(18 * t + j));
                  const handX = mix(23 + 17 * point - 12 * gasp, 18 + gap / 2, applaud);
                  const handY = mix(-12 - 23 * point - 29 * gasp - 7 * tense, -35, applaud);
                  limb(6, -31, 20 + 6 * point, -14 - 16 * point - 5 * gasp, handX, handY, role);
                  if (point > 0.45) line(cream, 2, handX, handY, handX + 9, handY - 2);
                  artificialArm(
                    -11,
                    -28,
                    1 - 18 * punch,
                    -11 - 30 * punch - 9 * gasp,
                    mix(13 - 30 * punch, 18 - gap / 2, applaud),
                    mix(-12 - 51 * punch - 29 * gasp - 7 * tense, -35, applaud),
                    role,
                  );
                },
                1,
                1,
                0.14 + 0.17 * tense - 0.14 * lob - 0.23 * clap + 0.04 * sin(4 * t + j),
              );
            },
            -j,
            1,
          );
        }
        for (const u of [-77, 77]) {
          line(ink, 9, u, -56, u, 1);
          line('#80617a', 2, u - 2, -56, u - 2, 0);
          plate(ink, u - 9, -2, 18, 6, 2);
          line('#ab7469', 1.6, u - 7, 0, u + 6, 0);
        }
        line(ink, 5, -77, -27, 77, -27);
        line('#534057', 1.5, -77, -28, 77, -28);
        line(ink, 7, -79, -56, 79, -56);
        line('#aa7362', 2, -79, -58, 79, -58);
      },
      size,
    );
  }

  function onlookers(
    x: number,
    y: number,
    scale: number,
    t: number,
    reaction: number,
    table: boolean,
  ) {
    local(
      x,
      y,
      () => {
        for (let i = 0; i < 6; i++) {
          const side = i % 2 ? 1 : -1;
          const distance = Math.floor(i / 2);
          const u = table ? side * (65 + distance * 32) : side * (45 + distance * 20);
          const v = (table ? -28 : -15) + Math.abs(u) * (table ? 0.13 : 0.12) + ((i * 7) % 5);
          const style = table ? (i * 3 + 5) % 8 : i;
          const size = 0.68 + ((style * 3) % 7) * 0.032;
          local(
            u,
            v,
            () => {
              const shade = vert(-63, 8, side > 0 ? '#372640' : '#283052', '#161730', '#101028');
              const rim = side > 0 ? '#a85675' : '#397991';
              const lift = reaction * (style % 3 ? 1 : 0.35);
              const lean = 2 * sin(t * 2 + i) + lift * 3;
              circ('#0a0c1d83', 0, 1, 18, 4);
              line(shade, 9, -6, -43, -8, -21, -11, 0);
              line(shade, 9, 5, -43, 7, -24, 12, 0);
              line(shade, 5, -14, 0, -8, 0);
              line(shade, 5, 9, 0, 16, 0);
              local(
                0,
                -42,
                () => {
                  path(
                    shade,
                    'M-11 5 L-15 -25 Q-15 -33 -5 -34 L-4 -41 H5 L6 -34 Q16 -33 15 -24 L11 5Z',
                  );
                  circ(shade, 1, -45, 10, 12);
                  if (style === 0) circ(shade, -6, -56, 6);
                  if (style === 1) path(shade, 'M-9 -48 L-13 -58 L-3 -55 L1 -61 L10 -55 L10 -45Z');
                  if (style === 2) path(shade, 'M-12 -43 Q-15 -62 5 -58 L12 -52 L21 -49 L2 -48Z');
                  if (style === 3)
                    path(shade, 'M-6 -50 Q-25 -60 -19 -39 L-24 -24 Q-10 -26 -12 -39Z');
                  if (style === 4) {
                    for (let j = 0; j < 6; j++) circ(shade, 8 * cos(j), -52 + 6 * sin(j), 6);
                  }
                  if (style === 5) path(shade, 'M-15 -28 L-13 -51 Q-6 -64 8 -55 L12 -30Z');
                  if (style === 6) {
                    circ(shade, -9, -45, 6, 9);
                    line(rim, 2, -11, -47, -10, -54, -5, -57);
                  }
                  if (style === 7) path(shade, 'M-7 -50 L-3 -64 L8 -62 L10 -52Z');
                  if (style === 0 || style === 5) path(shade, 'M-13 -19 L-20 20 L18 20 L11 -17Z');
                  if (style === 3 || style === 6) line(rim, 1.3, -10, -28, 11, -6);
                  line(rim, 1.4, 1, -56, 7, -54, 10, -49);
                  line(rim, 1.3, 6, -34, 13, -31, 15, -26);
                  if (style % 3 === 0) line(shade, 8, 11, -26, 21, -14, 13, -37);
                  else line(shade, 8, 11, -26, 19, -12, 16, 1);
                  line(shade, 8, -11, -26, -21, -13 - 22 * lift, -18, -5 - 48 * lift);
                  circ(shade, -18, -5 - 48 * lift, 5);
                  if (i % 2) line(rim, 2, -22, -9 - 47 * lift, -15, -9 - 47 * lift);
                },
                0.83 + (style % 4) * 0.12,
                1,
                0.07 + lean * 0.02,
              );
            },
            -side * size,
            size,
          );
        }
      },
      scale,
    );
  }

  function paintCan(col: string) {
    plate(ink, -5, -15, 10, 17, 2);
    block('#bdb1b0', -3.5, -13, 7, 12);
    block(col, -3.5, -11, 7, 8);
    line('#fff0bb', 1, -2, -10, -2, -5);
    block('#807490', -2, -16, 4, 3);
    block(col, -1, -18, 3, 2);
  }

  function streetArtist(t: number) {
    const phase = (t % 5.2) / 5.2;
    const spray = Math.max(0, Math.min(1, phase * 12, (0.73 - phase) * 12));
    const sweep = sin(phase * TAU * 3);
    const wrist = 42 + 7 * sweep * spray;
    const y = -17 - 10 * (1 - spray) + 1.5 * cos(phase * TAU * 6);
    // The lettering faces the audience even though the artist faces left.
    local(
      56,
      6,
      () => {
        poly('#19172e', -30, -9, 24, -9, 33, 10, -36, 10);
        line('#bb8071', 1.3, -36, 10, -30, -9, 24, -9, 33, 10);
        poly('#65546a', -26, -7, 22, -7, 29, 8, -31, 8);
        halo(0, 0, 31, 9, C, 0.42);
        local(
          0,
          0,
          () => {
            pen.ctx.transform(1, 0, -0.36, 1, 0, 0);
            label('BW', 0, 8, 24, '#d58b7e');
            line(C, 2, -23, 10, 13, 10);
          },
          1,
          0.64,
        );
        for (let i = 0; i < 20; i++) circ('#ff8766', 22 * sin(i * 27), 7 * cos(i * 13), 0.7);
      },
      -1,
      1,
    );
    local(-34, 1, () => paintCan(B));
    local(-45, 4, () => paintCan(C), 0.86);
    // One shin rests on the floor, with the other knee high against the chest.
    leg(3, -23, 18, -6, 1, A);
    line(ink, 15, 0, -22, -1, -4, -23, -5);
    line('#383456', 11, 0, -22, -1, -4, -23, -5);
    line('#e18564', 1.7, -5, -17, -7, -8, -21, -9);
    line(ink, 10, -23, -5, -26, -14);
    line('#ca8976', 2, -28, -5, -31, -14);
    const lean = 0.58 + 0.25 * spray + 0.055 * sweep;
    limb(23, -36, 39, -24, 36, 1, 'artist');
    local(0, -22, () => torso('artist', t, 0.26), 1, 1, lean);
    local(wrist, y, () => {
      local(-6, -6, () => paintCan(A), 1, 1, 2.38);
      if (spray > 0)
        alpha(spray, () => {
          poly('#ff985961', 5, 6, 7, 5, 29, 6 - y, 10, 6 - y);
          for (let i = 0; i < 19; i++) {
            const f = (t * 4 + i / 19) % 1;
            circ('#ffd18c', 6 + (13 + 7 * sin(i * 28)) * f, 6 - y * f, 0.8);
          }
        });
    });
    artificialArm(12, -47, 16, -24, wrist, y, 'artist');
  }

  function serviceRoute(vertical: boolean) {
    // Each stop has a clear approach from the aisle. The last coordinate faces the guest.
    const stops = vertical
      ? [
          [198, 693, -1],
          [259, 657, 1],
          [202, 718, -1],
          [246, 710, 1],
          [251, 688, 1],
        ]
      : [
          [391, 456, -1],
          [432, 388, -1],
          [444, 418, 1],
          [437, 450, 1],
          [422, 422, -1],
        ];
    // Close a seeded itinerary in the aisle so resuming after a long absence costs one lookup.
    const random = seededRandom(8718);
    const legs = [];
    let from = 0,
      to = 1,
      period = 0;
    for (let i = 0; i < 48; i++) {
      const a = stops[from],
        b = stops[to];
      const duration = i === 0 ? 2 : 1.2 + Math.hypot(a[0] - b[0], a[1] - b[1]) / 56;
      const pause = i === 0 ? 1.6 : 1.5 + random() * 1.7;
      legs.push({ from, to, start: period, duration, pause, stops });
      period += duration + pause;
      const choices = stops
        .map((_, j) => j)
        .filter((j) => j !== from && j !== to && (i < 45 || j > 1));
      from = to;
      to = i === 46 ? 0 : choices[Math.floor(random() * choices.length)];
    }
    return { period, legs };
  }

  function serveGuests(t: number, itinerary: ReturnType<typeof serviceRoute>) {
    const time = t % itinerary.period;
    const route =
      itinerary.legs.find((leg) => time < leg.start + leg.duration + leg.pause) ??
      itinerary.legs[0];
    const a = route.stops[route.from],
      b = route.stops[route.to];
    const elapsed = time - route.start;
    const u = Math.min(1, elapsed / route.duration);
    const f = u * u * (3 - 2 * u);
    let x = mix(a[0], b[0], f),
      y = mix(a[1], b[1], f);
    // The foreground crowd leaves an L-shaped aisle. Round the corner below their feet.
    if (!P && (route.from === 0 || route.to === 0)) {
      const other = route.from === 0 ? b : a;
      const d = route.from === 0 ? 1 - f : f;
      const x1 = mix(other[0], 430, d),
        x2 = mix(430, 426, d),
        x3 = mix(426, route.stops[0][0], d);
      x = mix(mix(x1, x2, d), mix(x2, x3, d), d);
      y = mix(mix(other[1], 456, d), 456, d);
    }
    if (P && (route.from === 1 || route.to === 1)) {
      const other = route.from === 1 ? b : a;
      const d = route.from === 1 ? f : 1 - f;
      x = mix(mix(259, 259, d), mix(255, other[0], d), d);
      y = mix(mix(657, 694, d), mix(694, other[1], d), d);
    }
    const size = P ? 0.56 + (y - 665) * 0.001 : 0.48 + (y - 388) * 0.002;
    const greeting = b[2] * gesture(elapsed, route.duration, route.duration + route.pause);
    footprint(x, y, size);
    local(x, y, () => waiter(t, greeting), size);
  }

  function floorScene(t: number, b: number, route: ReturnType<typeof serviceRoute>) {
    const { floor, danceX, photoX, photoY, gameX, gameY } = clubLayout();
    // Spill light from the bar and the stage separates the front row from the dancers.
    illuminate(() => {
      halo(P ? 100 : 116, floor - (P ? -36 : 55), 109, 65, '#e58c60', 0.2);
      halo(gameX, gameY - 39, 126, 60, '#4e9ec4', 0.21);
    });
    const artistX = P ? 342 : 520,
      artistY = floor - (P ? 8 : 16);
    footprint(artistX, artistY, 0.63);
    const size = P ? 0.58 : 0.69;
    local(artistX, artistY, () => streetArtist(t), -size, size);
    serveGuests(t, route);
    const table = tablePlay(t);
    {
      const play = livePlay(t);
      onlookers(gameX, gameY - 14, P ? 0.72 : 0.68, t, table.clap, true);
      halo(gameX, gameY - 60, 69, 34, '#eb9b74', 0.16);
      railFans(t, table, gameX, gameY - 21, P ? 0.56 : 0.59);
      const x = P ? 100 : 121,
        y = P ? floor + 79 : floor - 23;
      onlookers(
        x,
        y - 6,
        P ? 0.75 : 0.88,
        t,
        play.goal ? sin(((play.age - 5.47) * PI) / 1.78) : 0,
        false,
      );
      for (const side of [-1, 1]) footprint(x + side * 22, y, 0.7);
      halo(x, y - 38, 64, 59, '#5da2be', 0.23);
      local(x, y, () => tvSupporters(t, play), P ? 0.65 : 0.8);
    }
    for (const j of [-1, 1]) {
      halo(gameX + j * 65, gameY - 46, 31, 43, j < 0 ? '#6bb7ca' : '#f29a70', 0.27);
      halo(gameX + j * 65, gameY, 45, 9, j < 0 ? '#64abc8' : '#dd8e65', 0.2);
    }
    local(gameX, gameY, () => game(t, table), P ? 0.57 : 0.56);

    illuminate(() => {
      for (const [x, y, c] of [
        [danceX, floor, C],
        [photoX, photoY, B],
      ] as const) {
        halo(x - 21, y - 46, 105, 46, c, 0.093 + 0.05 * b);
        beam(x - 72, y - 97, x + 62, y + 12, c, 33, 0.087);
      }
    });
    listeners(t);
  }
  return { floorScene, serviceRoute };
}
