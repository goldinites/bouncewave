import { expect, it } from 'vitest';
import { BeatSequence, lightLevel, MotionLoop } from '@/scenes/composition/SceneAnimation';
import { placeRow, scatterRow } from '@/scenes/composition/ScenePlacement';
import { seededRandom } from '@/shared/random';

it('wraps phase offsets and skips entire trips without stepping through them', () => {
  const loop = new MotionLoop(8);
  loop.advance(1, 2);
  expect(loop.position(0.875)).toBeCloseTo(0.125);
  loop.advance(8001);
  expect(loop.position(0)).toBeCloseTo(0.375);
  expect(() => new MotionLoop(0)).toThrow(RangeError);
});

it('advances a light pattern only on fresh attacks and never replays hidden beats', () => {
  const rhythm = new BeatSequence({ ON: 0.75, OFF: 0.4 });
  const pattern = [0.1, 0.6, 1] as const;
  expect(rhythm.sample(1)).toBe(true);
  expect(rhythm.sample(1)).toBe(false);
  expect(lightLevel(pattern, rhythm.beat, 1)).toBe(1);
  rhythm.resume();
  expect(rhythm.beat).toBe(1);
  expect(rhythm.sample(0.9)).toBe(true);
  expect(lightLevel(pattern, rhythm.beat, 1)).toBe(0.1);
});

it('places regular rows and seeded stands with bounded gaps', () => {
  const row: number[] = [];
  placeRow({ start: 2, step: 3, count: 4 }, (x) => row.push(x));
  expect(row).toEqual([2, 5, 8, 11]);
  const stand = { start: -4, end: 50, step: 5, spread: 3 };
  const xs: number[] = [];
  scatterRow(stand, seededRandom(44), (x) => xs.push(x));
  expect(xs[0]).toBe(-4);
  for (let i = 1; i < xs.length; i++) {
    expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(5);
    expect(xs[i] - xs[i - 1]).toBeLessThan(8);
    expect(xs[i]).toBeLessThan(50);
  }
  expect(() => scatterRow({ ...stand, step: 0 }, seededRandom(44), () => {})).toThrow(RangeError);
});
