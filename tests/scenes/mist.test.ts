import { describe, expect, it, vi } from 'vitest';
import { Mist } from '@/scenes/effects/Mist';
import { seededRandom } from '@/shared/random';
import { fakeContext } from '../helpers/fakeContext';

const setup = () => {
  const { ctx } = fakeContext();
  ctx.imageSmoothingEnabled = true;
  const stamp = vi.fn(
    (
      g: CanvasRenderingContext2D,
      _color: string,
      _x: number,
      _y: number,
      _r: number,
      _alpha: number,
      _additive: boolean,
    ) => g.imageSmoothingEnabled,
  );
  const random = vi.fn(seededRandom(46));
  const mist = new Mist<string>(
    {
      count: 3,
      rise: 0.05,
      sway: 8,
      opacity: 0.15,
      hotOpacity: 0.2,
      fogCount: 4,
      fogOpacity: 0.1,
      fogHeat: 0.05,
      fogPulse: 0.1,
      fogColor: (u) => (u < 0.5 ? 'blue' : 'gold'),
      stamp,
    },
    random,
  );
  return { ctx, stamp, mist, random };
};

const area = { left: 0, width: 500, time: 0, heat: 0, color: 'white' };
const steam = { ...area, bottom: 400, travel: 240, scale: 1, clearCenter: 250, clearRadius: 60 };
const fog = { ...area, top: 200, edgeDrop: 50, pulse: 0 };

describe('Mist', () => {
  it('keeps animated fog behind an independent steam pass and restores sampling', () => {
    const { ctx, mist, stamp } = setup();
    mist.fog(ctx, fog);
    expect(mist.fogCount).toBe(18);
    const lights = stamp.mock.calls.filter((call) => call[6]);
    expect(lights.map((call) => call[1])).toEqual(['blue', 'blue', 'gold', 'gold']);
    expect(stamp.mock.results.every((result) => result.value === false)).toBe(true);
    expect(ctx.imageSmoothingEnabled).toBe(true);
    stamp.mockClear();
    mist.fog(ctx, { ...fog, pulse: 1 });
    expect(stamp.mock.calls[0][5]).toBeGreaterThan(lights[0][5]);
    stamp.mockClear();
    ctx.imageSmoothingEnabled = false;
    mist.steam(ctx, steam);
    expect(stamp).toHaveBeenCalledTimes(mist.steamCount);
    expect(ctx.imageSmoothingEnabled).toBe(false);
  });

  it('recycles puffs without reseeding and limits glow to nearby light', () => {
    const { ctx, mist, random, stamp } = setup();
    const draws = random.mock.calls.length;
    mist.advance(180, 1);
    mist.steam(ctx, steam);
    for (const [, , x, y] of stamp.mock.calls) {
      expect(x).toBeGreaterThanOrEqual(-8);
      expect(x).toBeLessThanOrEqual(508);
      expect(y).toBeGreaterThanOrEqual(160);
      expect(y).toBeLessThanOrEqual(400);
    }
    const first = stamp.mock.calls[0];
    stamp.mockClear();
    mist.steam(ctx, {
      ...steam,
      heat: 1,
      light: { x: first[2], radius: 1, color: 'pink', strength: 1 },
    });
    expect(stamp.mock.calls[0][5]).toBeGreaterThan(first[5]);
    expect(stamp.mock.calls.filter((call) => call[6]).map((call) => call[1])).toEqual(['pink']);
    expect(random).toHaveBeenCalledTimes(draws);
  });

  it('restores sampling when a sprite fails', () => {
    const { ctx, mist, stamp } = setup();
    stamp.mockImplementationOnce(() => {
      throw new Error('sprite');
    });
    expect(() => mist.steam(ctx, steam)).toThrow('sprite');
    expect(ctx.imageSmoothingEnabled).toBe(true);
  });
});

it('fades fog wisps before skipping their stamps without moving the base layer', () => {
  const { ctx, mist, stamp } = setup();
  mist.fog(ctx, fog);
  const full = stamp.mock.calls.slice();
  stamp.mockClear();
  mist.fog(ctx, { ...fog, wispAlpha: 0.5 });
  expect(stamp.mock.calls[2][5]).toBeCloseTo(full[2][5] / 2);
  stamp.mockClear();
  mist.fog(ctx, { ...fog, wispAlpha: 0 });
  expect(stamp.mock.calls).toHaveLength(8);
  expect(stamp.mock.calls[0].slice(1)).toEqual(full[0].slice(1));
});
