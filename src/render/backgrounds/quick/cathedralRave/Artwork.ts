import { createBrush } from '@/render/backgrounds/quick/cathedralRave/Brush';
import { createStone } from '@/render/backgrounds/quick/cathedralRave/Stone';
import { createHall } from '@/render/backgrounds/quick/cathedralRave/Hall';
import { createShow } from '@/render/backgrounds/quick/cathedralRave/Show';
import { createSkyline } from '@/render/backgrounds/quick/cathedralRave/Skyline';
import { createFigure } from '@/render/backgrounds/quick/cathedralRave/Figure';
import { createRally } from '@/render/backgrounds/quick/cathedralRave/Rally';
import { createBar } from '@/render/backgrounds/quick/cathedralRave/Bar';
import { createGuests } from '@/render/backgrounds/quick/cathedralRave/Guests';
import { createDance } from '@/render/backgrounds/quick/cathedralRave/Dance';
import { BackgroundFrame } from '@/scenes/Background';
export interface ShowPlan extends Pick<
  ReturnType<typeof createBrush>,
  'X' | 'Y' | 'R' | 'F' | 'figures' | 'windows' | 'lights' | 'rays'
> {
  projection: HTMLCanvasElement;
  consoleLayer: HTMLCanvasElement;
  feed: ReturnType<ReturnType<typeof createShow>['arenaFeed']>;
  fog: HTMLCanvasElement[];
  crowd: ReturnType<ReturnType<typeof createDance>['clubGuests']>;
  motes: number[][];
  dust: number[][];
}
export function createArtwork(vertical: boolean) {
  const brush = createBrush(vertical);
  const stone = createStone(brush);
  const district = createSkyline(brush, stone);
  const figure = createFigure(brush);
  const hall = createHall(brush, figure);
  const dance = createDance(brush, figure);
  const rally = createRally(brush, figure);
  const bar = createBar(figure, brush);
  const show = createShow(brush, dance, bar);
  const guests = createGuests(brush, figure, bar, rally, hall);
  const {
    P,
    w,
    h,
    X,
    F,
    Y,
    R,
    windows,
    lights,
    rays,
    figures,
    grad,
    vert,
    halo,
    camera,
    block,
    beam,
    texture,

    B,
    C,
    sin,
    r,
    local,
    alpha,
    fallenStone,
    creeper,
  } = brush;
  const { skyline, cathedralWalls, airTraffic, paving, glassFloor } = district;
  const { club, arenaWall, stage, foreground } = hall;
  const { crowdScene, party, organFront, roseProjection, arenaFeed } = show;
  const { mist, clubGuests } = dance;
  const { floorScene, serviceRoute } = guests;
  const { bartender } = bar;
  const { illuminate, pen, lighting } = brush;
  function target(ctx: CanvasRenderingContext2D) {
    pen.ctx = ctx;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }
  function cityscape(ctx: CanvasRenderingContext2D) {
    target(ctx);
    camera(X, F);
    skyline();
  }
  let consoleLayer: HTMLCanvasElement;
  let crowd: ShowPlan['crowd'];
  function nave(ctx: CanvasRenderingContext2D, city: HTMLCanvasElement) {
    target(ctx);
    camera(X, F);
    cathedralWalls();
    // The distant end loses contrast in the haze. Keep the floor open around the dance floor.
    halo(X, F - 55, w * 0.46, h * 0.36, '#768fc8', 0.13);
    block(vert(Y - 35, F, '#21204a00', '#201b3f73'), 0, Y - 35, w, F - Y + 35);
    paving(city);
    for (const [x, y, c, d] of windows) {
      if (d < 48) continue;
      beam(x, y - 44, X + (X - x) * 0.35, F + 51, c, 73, 0.12);
      beam(x, y - 14, X + (X - x) * 0.18, F + 59, c, 31, 0.08);
    }
    {
      glassFloor();
      for (const side of [-1, 1]) {
        const u = X + side * R * 1.52;
        fallenStone(u, F + 7, 27);
        creeper(u, F + 2, 25, 11, 7);
      }
    }
    club();
    arenaWall();
    stage();
    // Keep the side chapels cool so the organ remains the warmest part of the nave.
    block(
      grad(0, 0, w, 0, '#18103830', '#1d154824', '#18144006', '#13184d21', '#08174130'),
      0,
      0,
      w,
      h,
    );
    // Neon from the side chapels falls across the stone, clear of the ball's central lane.
    illuminate(() => {
      halo(P ? 72 : 123, F - 42, w * 0.25, 127, '#fa486d', 0.22);
      halo(w - (P ? 58 : 115), F - 71, w * 0.23, 150, '#00cbff', 0.23);
      halo(X - 55, F + 38, 127, 23, '#ff8534', 0.25);
      halo(X + 66, F + 54, 117, 19, '#08d1ef', 0.23);
    });
    consoleLayer = organFront();
    pen.ctx = ctx;
    texture(0, 0, w, h, 720);
    crowd = clubGuests();
  }
  let v: ShowPlan;
  const route = serviceRoute(vertical);
  // Diffuse light needs fewer pixels than the brass, the characters and the masonry.
  const wash = brush.surface(w / 2, h / 2);
  const glow = wash.getContext('2d')!;
  function front(ctx: CanvasRenderingContext2D) {
    target(ctx);
    foreground();
    const dust = Array.from({ length: 94 }, () => [r(0, w), r(0, h), r(0.3, 1.35), r(3, 14)]);
    v = {
      X,
      Y,
      R,
      F,
      figures,
      windows,
      lights,
      rays,
      dust,
      consoleLayer,
      crowd,
      projection: roseProjection(),
      fog: [mist(C), mist(B)],
      feed: arenaFeed(),
      motes: Array.from({ length: 92 }, () => [r(-70, 24), r(0, 240), r(0.3, 1.19), r(3, 14)]),
    };
  }
  let skylineTint: CanvasGradient, skylineHeat: CanvasGradient, hallHeat: CanvasGradient;
  function edges(ctx: CanvasRenderingContext2D) {
    target(ctx);
    skylineTint = vert(0, h * 0.68, '#120e3725', '#22125841', '#10165865', '#201444ad');
    skylineHeat = vert(0, h * 0.7, '#06184c35', '#13377630', '#035a8441');
    hallHeat = vert(0, h, '#27166319', '#05356a25', '#15195509');
    const vign = pen.ctx.createRadialGradient(
      w / 2,
      h / 2,
      120,
      w / 2,
      h / 2,
      Math.hypot(w, h) / 2,
    );
    vign.addColorStop(0, '#00000000');
    vign.addColorStop(0.7, '#05031a1a');
    vign.addColorStop(1, '#01021761');
    block(vign, 0, 0, w, h);
  }
  function traffic(frame: BackgroundFrame, t: number, heat: number) {
    target(frame.ctx);
    pen.animated = true;
    pen.mode = frame.laserIntensity < 0.7;
    pen.ctx.save();
    camera(v.X, v.F);
    airTraffic(t, v.X, v.F);
    pen.ctx.restore();
    block(skylineTint, 0, 0, w, h);
    if (heat > 0) alpha(heat, () => block(skylineHeat, 0, 0, w, h));
  }
  function brightness(frame: BackgroundFrame, heat: number, win: number) {
    return Math.min(1.11, 0.47 + 0.47 * frame.laserIntensity + 0.19 * heat + win * 0.18);
  }
  function danceFloor(
    frame: BackgroundFrame,
    t: number,
    heat: number,
    victory: number,
    win: number,
    b: number,
  ) {
    target(frame.ctx);
    pen.victory = victory;
    pen.detail = frame.detailReduction ?? 0;
    pen.spectrum = frame.spectrum;
    const q = brightness(frame, heat, win);
    if (heat > 0) alpha(heat, () => block(hallHeat, 0, 0, w, h));
    target(glow);
    glow.clearRect(0, 0, w / 2, h / 2);
    glow.save();
    glow.scale(0.5, 0.5);
    camera(X, F);
    party(v, t, b, q, heat);
    glow.restore();
    target(frame.ctx);
    illuminate(() => pen.ctx.drawImage(wash, 0, 0, w, h));
  }
  function dancers(frame: BackgroundFrame, t: number, heat: number, win: number, b: number) {
    target(frame.ctx);
    const q = brightness(frame, heat, win);
    pen.ctx.save();
    camera(X, F);
    crowdScene(v, t, b, q, win, heat);
    const scale = P ? 0.66 : 1;
    local(
      (P ? 66 : 109) - 2 * scale,
      v.F + (P ? 65 : 46) - 31 * scale,
      () => bartender(t),
      0.73 * scale,
    );

    if (pen.detail < 1)
      for (const [x, y, a, l] of v.dust) {
        const px = x + sin(t * 0.6 + y) * 11,
          py = (y + h - ((t * l) % h)) % h;
        block('#ffcf986e', px, py, a, a);
      }
    pen.ctx.restore();
  }
  function players(ctx: CanvasRenderingContext2D, t: number, b: number) {
    target(ctx);
    floorScene(t, b, route);
  }
  function surfaces() {
    return v
      ? [wash, consoleLayer, v.projection, ...v.fog, v.feed.frame, v.feed.backdrop]
      : consoleLayer
        ? [wash, consoleLayer]
        : [wash];
  }
  return {
    dancers,
    lighting,
    ready: () => !!v,
    cityscape,
    nave,
    front,
    edges,
    traffic,
    danceFloor,
    players,
    surfaces,
  };
}
