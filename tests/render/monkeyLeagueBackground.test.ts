import { MonkeyLeagueHeat } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueHeat';
import { MonkeyLeagueMatch } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueMatch';
import { SceneLighting } from '@/scenes/effects/SceneLighting';
import { describe, expect, it, vi } from 'vitest';
import { FallingParticles } from '@/scenes/effects/FallingParticles';
import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { MonkeyLeagueBackground } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueBackground';
import { seededRandom } from '@/shared/random';
import { fakeContext } from '../helpers/fakeContext';

const renderFrame = (
  background: MonkeyLeagueBackground,
  isRotated: boolean,
  celebration = 0,
  pylons?: number[],
  detailReduction = 0,
) => {
  const { ctx, spies } = fakeContext();
  if (pylons)
    spies.fillRect.mockImplementation(() => {
      if (ctx.fillStyle === '#ff4040') pylons.push(ctx.globalAlpha);
    });
  spies.createLinearGradient.mockReturnValue({ addColorStop: vi.fn() });
  spies.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
  const spectrum = new AudioSpectrum();
  spectrum.update(null);
  background.render({
    ctx,
    spectrum,
    pulse: 0.5,
    time: 3,
    isRotated,
    laserIntensity: 1,
    climax: 0,
    celebration,
    detailReduction,
  });
  return spies;
};

const ball = (drawX: number, drawY: number) => ({ drawX, drawY });

describe('MonkeyLeagueBackground', () => {
  it.each([false, true])(
    'keeps the rally and the hotel while thinning secondary effects (portrait %s)',
    (portrait) => {
      const scene = new MonkeyLeagueBackground(seededRandom(17));
      const draw = (level: number) => {
        const spies = renderFrame(scene, portrait, 1, undefined, level);
        expect(spies.strokeText).toHaveBeenCalledWith('HOTEL SARU', 0, 0);
        const ball = spies.ellipse.mock.calls.find(([, , r]) => r === 2.35);
        expect(ball).toBeDefined();
        return { ball, rects: spies.fillRect.mock.calls.length };
      };
      const full = draw(0),
        medium = draw(1),
        low = draw(2);
      expect(medium.rects).toBeLessThan(full.rects);
      expect(low.rects).toBeLessThan(medium.rects);
      expect(low.ball).toEqual(full.ball);
      expect(draw(0)).toEqual(full);
    },
  );
  it('raises steam and wind before the aurora and never rewinds the animation on cooling', () => {
    const heat = new MonkeyLeagueHeat();
    heat.sample(0.65, false);
    expect(heat.gust).toBeGreaterThan(0);
    expect(heat.peak).toBe(0);
    heat.advance(1);
    const warm = heat.vapour;
    heat.sample(1, false);
    expect(heat.peak).toBe(1);
    heat.advance(1);
    expect(heat.vapour - warm).toBeGreaterThan(warm);
    const peak = heat.vapour;
    heat.sample(0, false);
    heat.advance(1);
    expect(heat.vapour).toBeGreaterThan(peak);
    expect(heat.vapour - peak).toBeLessThan(warm);
    expect(heat.gust).toBe(0);
    heat.sample(1, true);
    expect(heat.gust).toBe(0);
    expect(heat.peak).toBe(1);
  });
  it('links alternating forehands to contact and stops them when the little ball falls', () => {
    const league = new MonkeyLeagueMatch();
    expect(league.pose(-1, false).hit).toBe(1);
    league.advance(0.85, false);
    expect(league.pose(1, false).load).toBeGreaterThan(0.95);
    league.advance(0.21, false);
    expect(league.pose(1, false).hit).toBeCloseTo(1);
    expect(league.pose(-1, false).hit).toBe(0);
    league.advance(0.13, false);
    expect(league.pose(1, false).reach).toBeCloseTo(1);
    league.drop();
    expect(league.pose(1, false).reach).toBe(0);
  });
  it.each([false, true])(
    'keeps victory local and lets the resort settle again (portrait %s)',
    (portrait) => {
      const scene = new MonkeyLeagueBackground(seededRandom(27));
      scene.triggerDrop();
      const frame = renderFrame(scene, portrait);
      const [w, h] = portrait ? [500, 800] : [800, 500];
      expect(frame.fillRect).not.toHaveBeenCalledWith(0, 0, w, h);
      expect(frame.fillText.mock.calls.some(([label]) => label === 'z')).toBe(false);
      scene.advance(4, 0, 0);
      expect(
        renderFrame(scene, portrait).fillText.mock.calls.some(([label]) => label === 'z'),
      ).toBe(true);
    },
  );
  it('keeps both seeded layouts through a turn and a cache rebuild', () => {
    class Resort extends MonkeyLeagueBackground {
      layout(portrait: boolean) {
        const { backCedars, frontCedars, windows } = portrait
          ? this.layers.portrait
          : this.layers.landscape;
        return { backCedars, frontCedars, windows };
      }
    }
    const random = vi.fn(seededRandom(17));
    const resort = new Resort(random);
    const reference = new Resort(seededRandom(17));
    const other = new Resort(seededRandom(18));
    random.mockClear();
    for (const portrait of [false, true, false, true]) {
      renderFrame(resort, portrait);
      resort.releaseCache();
      const layout = resort.layout(portrait);
      expect(layout).toEqual(reference.layout(portrait));
      expect(layout.frontCedars).not.toEqual(other.layout(portrait).frontCedars);
      expect(layout.windows).toHaveLength(portrait ? 4 * 6 : 3 * 8);
      expect(layout.windows[1].x).toBeGreaterThan(layout.windows[0].x);
    }
    expect(random).not.toHaveBeenCalled();
  });

  it('holds cable travel and the light chase with reduced motion, including hidden time', () => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = vi.spyOn(media, 'matches', 'get').mockReturnValue(true);
    const query = vi.spyOn(window, 'matchMedia').mockReturnValue(media);
    try {
      const resort = new MonkeyLeagueBackground(seededRandom(19));
      const sample = () => {
        const pylons: number[] = [];
        const frame = renderFrame(resort, false, 0, pylons);
        const cabins = frame.roundRect.mock.calls.filter(([, , w, h]) => w === 20 && h === 16);
        expect(cabins).toHaveLength(5);
        // The camera pans independently of the cable. The height follows the cable alone.
        expect(pylons.length).toBeGreaterThan(0);
        return { heights: cabins.map(([, y]) => y), pylons };
      };
      const start = sample();
      resort.advance(1, 1, 1);
      resort.resume(30);
      expect(sample()).toEqual(start);
      reduced.mockReturnValue(false);
      resort.advance(1, 1, 1);
      const moving = sample();
      expect(moving.heights).not.toEqual(start.heights);
      expect(moving.pylons).not.toEqual(start.pylons);
      resort.resume(30);
      expect(sample().pylons).toEqual(moving.pylons);
    } finally {
      query.mockRestore();
      reduced.mockRestore();
    }
  });

  it('reuses the resort across beats and rebuilds it when the phone turns', () => {
    const { ctx, spies } = fakeContext();
    spies.createLinearGradient.mockReturnValue({ addColorStop: vi.fn() });
    spies.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
    spies.measureText.mockReturnValue({ width: 90 });
    const canvases = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as RenderingContext);
    try {
      const resort = new MonkeyLeagueBackground();
      expect(resort.cacheBytes).toBe(0);
      resort.prepareNext(ctx, false);
      const partial = resort.cacheBytes;
      expect(partial).toBeGreaterThan(0);
      const landscape = renderFrame(resort, false);
      expect(resort.cacheBytes).toBeGreaterThan(partial);
      const sky = landscape.drawImage.mock.calls[0][0] as HTMLCanvasElement;
      const painted = spies.createLinearGradient.mock.calls.length;
      expect(painted).toBeGreaterThan(0);
      resort.advance(1 / 60, 1, 1, ball(720, 180));
      const next = renderFrame(resort, false, 1);
      expect(next.drawImage.mock.calls[0][0]).toBe(sky);
      expect(spies.createLinearGradient).toHaveBeenCalledTimes(painted);

      const portrait = renderFrame(resort, true);
      expect(portrait.drawImage.mock.calls[0][0]).not.toBe(sky);
      expect(sky.width).toBe(0);
      expect(spies.createLinearGradient.mock.calls.length).toBeGreaterThan(painted);
      const portraitSky = portrait.drawImage.mock.calls[0][0] as HTMLCanvasElement;
      resort.releaseCache();
      expect(portraitSky.width).toBe(0);
      expect(resort.cacheBytes).toBe(0);
      renderFrame(resort, true);
      expect(resort.cacheBytes).toBeGreaterThan(0);
    } finally {
      canvases.mockRestore();
    }
  });

  it('draws the resort, its signs and its bathers in both orientations', () => {
    const background = new MonkeyLeagueBackground();

    for (const isRotated of [false, true]) {
      const spies = renderFrame(background, isRotated);
      expect(spies.quadraticCurveTo).toHaveBeenCalled(); // cedars and the spout's water
      for (const text of ['HOTEL SARU', '猿', 'の', '湯']) {
        expect(spies.strokeText).toHaveBeenCalledWith(text, 0, 0);
      }
      expect(spies.ellipse).toHaveBeenCalled(); // the bathers, boulders and ripples
      expect(spies.rotate.mock.calls.some(([angle]) => angle === Math.PI / 2)).toBe(isRotated);
      expect(spies.fillText).toHaveBeenCalledWith('KŌSEI', expect.any(Number), expect.any(Number));
      expect(spies.fillText).toHaveBeenCalledWith('PRISM', expect.any(Number), 18);
      expect(spies.fillText).not.toHaveBeenCalledWith('HOTEL SARU', 0, 18);
    }
  });

  it('drops the small ball into the pool at a goal and resumes the rally', () => {
    const resort = new MonkeyLeagueBackground();
    const balls = () =>
      renderFrame(resort, false).ellipse.mock.calls.filter(([, , r]) => r === 2.35);
    const start = balls();
    expect(start).toHaveLength(1);
    resort.advance(0.35, 0, 0);
    expect(balls()[0][0]).toBeGreaterThan(start[0][0]);
    resort.onGoal();
    resort.advance(0.7, 0, 0);
    expect(balls()).toHaveLength(0);
    resort.advance(1, 0, 0);
    expect(balls()).toHaveLength(1);
  });

  it("follows the ball with the bathers' eyes", () => {
    const pupils = (x: number) => {
      const background = new MonkeyLeagueBackground();
      for (let i = 0; i < 120; i++) background.advance(1 / 60, 0, 0, ball(x, 250));
      // The pupils are the dark discs drawn just after the eyes' whites
      const spies = renderFrame(background, false);
      const fills = spies.arc.mock.calls.filter(([, , r]) => r > 0.05 && r < 0.08);
      return fills.reduce((sum, [px]) => sum + px, 0);
    };
    expect(pupils(780)).toBeGreaterThan(pupils(20));
  });

  it('dives the young one on a win and brings it back up, its splash gone', () => {
    const background = new MonkeyLeagueBackground();
    // The splash's drops are arcs of radius 2.
    const drops = () =>
      renderFrame(background, false).arc.mock.calls.filter(([, , r]) => r === 2).length;
    const before = drops();

    background.triggerDrop();
    background.advance(0.2, 0, 1, null);
    expect(drops()).toBe(before + 18);

    for (let i = 0; i < 40; i++) background.advance(0.1, 0, 0, null);
    expect(drops()).toBe(before);
  });

  it('finishes a dive and the goal reaction while off screen', () => {
    const resort = new MonkeyLeagueBackground();
    resort.triggerDrop();
    resort.resume(600);
    const frame = renderFrame(resort, false);
    expect(frame.fillText.mock.calls.some(([text]) => text === 'z')).toBe(true);
    expect(frame.ellipse.mock.calls.some(([, , r]) => r === 2.35)).toBe(true);
  });

  it('wakes the sleeper on a goal, and lets it doze off again', () => {
    const background = new MonkeyLeagueBackground();
    const zs = () =>
      renderFrame(background, false).fillText.mock.calls.filter(([t]) => t === 'z').length;
    expect(zs()).toBe(1);

    background.onGoal();
    background.advance(0.1, 0, 0, null);
    expect(zs()).toBe(0);

    for (let i = 0; i < 40; i++) background.advance(0.1, 0, 0, null);
    expect(zs()).toBe(1);
  });

  it('keeps both snow planes through eviction and a turn without simulating hidden time', () => {
    const resort = new MonkeyLeagueBackground();
    const render = vi.spyOn(FallingParticles.prototype, 'render');
    const advance = vi.spyOn(FallingParticles.prototype, 'advance');
    try {
      renderFrame(resort, false);
      const [far, near] = render.mock.contexts;
      expect(far).toHaveProperty('count', 48);
      expect(near).toHaveProperty('count', 35);
      resort.releaseCache();
      resort.resume(600);
      expect(advance).not.toHaveBeenCalled();
      resort.advance(1 / 60, 0, 1);
      expect(advance).toHaveBeenCalledTimes(2);
      renderFrame(resort, true);
      expect(render.mock.contexts[2]).toBe(far);
      expect(render.mock.contexts[3]).toBe(near);
    } finally {
      render.mockRestore();
      advance.mockRestore();
    }
  });

  it('keeps the snow and the steam in frame as it advances', () => {
    const background = new MonkeyLeagueBackground();
    for (let i = 0; i < 1200; i++) background.advance(0.05, i % 8 === 0 ? 1 : 0, 1, null);

    for (const isRotated of [false, true]) {
      const spies = renderFrame(background, isRotated);
      const [width, height] = isRotated ? [500, 800] : [800, 500];
      for (const [x, y] of spies.fillRect.mock.calls) {
        expect(x).toBeGreaterThan(-100);
        expect(x).toBeLessThan(width + 100);
        expect(y).toBeGreaterThan(-100);
        expect(y).toBeLessThan(height + 100);
      }
    }
  });
});

it('bakes the facade once per scale and keeps the sign reactive without parsing SVG', () => {
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString');
  try {
    const scene = new MonkeyLeagueBackground(seededRandom(27));
    const { ctx, spies } = fakeContext();
    spies.createLinearGradient.mockReturnValue({ addColorStop: vi.fn() });
    spies.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
    spies.measureText.mockReturnValue({ width: 90 });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    const prepare = (portrait: boolean, scale: number) => {
      spies.getTransform.mockReturnValue({ a: scale, b: 0 });
      for (let i = 0; i < 4; i++) scene.prepareNext(ctx, portrait);
      return scene.cacheBytes;
    };
    const facade = vi.fn();
    spies.fillRect.mockImplementation(() => {
      if (ctx.fillStyle === '#33193c') facade();
    });
    const neon = vi.spyOn(SceneLighting.prototype, 'neonText');
    const before = prepare(false, 1);
    expect(before).toBeGreaterThan(0);
    const baked = facade.mock.calls.length;
    expect(baked).toBeGreaterThan(0);
    const spectrum = new AudioSpectrum();
    spectrum.update(null);
    for (const pulse of [0, 1]) {
      scene.render({
        ctx,
        spectrum,
        pulse,
        time: 2,
        isRotated: false,
        laserIntensity: 1,
        climax: 0,
        celebration: 0,
      });
    }
    expect(facade).toHaveBeenCalledTimes(baked);
    const brightness = neon.mock.calls.filter((call) => call[1] === 0).map((call) => call[8]);
    expect(brightness[1]).toBeGreaterThan(brightness[0]);
    expect(prepare(false, 2)).toBeGreaterThan(before);
    expect(facade.mock.calls.length).toBeGreaterThan(baked);
    prepare(true, 1);
    scene.releaseCache();
    expect(scene.cacheBytes).toBe(0);
    expect(prepare(false, 1)).toBe(before);
    expect(parse.mock.calls.filter(([, mode]) => mode === 'image/svg+xml')).toHaveLength(0);
  } finally {
    vi.restoreAllMocks();
  }
});
