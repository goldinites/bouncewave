import { expect, it, vi } from 'vitest';
import { Ripples, WaterReflection } from '@/scenes/effects/Water';
import { fakeContext } from '../helpers/fakeContext';

const MIRROR = {
  line: 60,
  height: 20,
  slices: 2,
  gap: 4,
  compression: 0.8,
  left: (y: number) => y - 60,
  right: 80,
  opacity: 0.5,
  fade: 0.1,
  wobble: { rate: 1, phase: 0, amplitude: 2, growth: 1 },
};
const RINGS = { count: 2, life: 2, color: '#ffffff', opacity: 0.6, spread: 20, height: 2, rise: 4 };
const SOURCES = [
  { x: 10, y: 15, radius: 5, depth: 1 },
  { x: 22, y: 40, radius: 3, depth: 2 },
];

it('mirrors the cropped bank from bottom to top at the current scale and camera offset', () => {
  const { ctx, spies } = fakeContext();
  const left = vi.fn(MIRROR.left);
  const water = new WaterReflection({ ...MIRROR, left });
  const canvas = document.createElement('canvas');
  ctx.globalAlpha = 0.75;
  water.render(ctx, { canvas, scale: 2, top: 30, height: 70 }, -3.5, 0);
  expect(spies.drawImage.mock.calls[0]).toEqual([canvas, 8, 40, 152, 20, 0.5, 64, 76, 10]);
  expect(spies.drawImage.mock.calls[1]).toEqual([canvas, 24, 20, 136, 20, 8.5, 72, 68, 10]);
  expect(ctx.globalAlpha).toBe(0.75);
  water.render(ctx, null, 0, 0);
  expect(spies.drawImage).toHaveBeenCalledTimes(2);
  const rebuilt = document.createElement('canvas');
  water.render(ctx, { canvas: rebuilt, scale: 1, top: 20, height: 80 }, 5, Math.PI / 2);
  expect(spies.drawImage.mock.calls[2]).toEqual([rebuilt, 4, 30, 76, 10, 11, 64, 76, 10]);
  expect(left).toHaveBeenCalledTimes(2);
});

it('skips empty strips and keeps light streaks within the chosen vertical range', () => {
  const { ctx, spies } = fakeContext();
  const water = new WaterReflection({ ...MIRROR, right: 4 });
  water.render(
    ctx,
    { canvas: document.createElement('canvas'), scale: 1, top: 0, height: 100 },
    0,
    0,
  );
  expect(spies.drawImage).not.toHaveBeenCalled();
  water.streak(ctx, 100, 75, 5, '#ffffff', 0.4, 10, 1);
  expect(spies.fillRect.mock.calls.map(([, y]) => y)).toEqual([65, 69, 73]);
});

it('keeps the age of an active ring but resolves its position on the new plane after a turn', () => {
  const { ctx, spies } = fakeContext();
  const ripples = new Ripples(RINGS);
  ripples.emit(1);
  ripples.render(ctx, SOURCES, (depth) => -2 * depth);
  expect(spies.ellipse.mock.calls[0].slice(0, 4)).toEqual([18, 40, 3, 2]);
  ripples.advance(1);
  ripples.render(ctx, [SOURCES[0], { x: 50, y: 80, radius: 7, depth: 2 }], (depth) => 3 * depth);
  expect(spies.ellipse.mock.calls[1].slice(0, 4)).toEqual([56, 80, 17, 4]);
  ripples.advance(1);
  ripples.render(ctx, SOURCES, () => 0);
  expect(spies.ellipse).toHaveBeenCalledTimes(2);
});

it('replaces the oldest ring at capacity and expires all hidden ripples in one step', () => {
  const { ctx, spies } = fakeContext();
  const ripples = new Ripples(RINGS);
  ripples.emit(0);
  ripples.advance(0.5);
  ripples.emit(1);
  ripples.emit(1);
  ripples.render(ctx, SOURCES, () => 0);
  expect(spies.ellipse.mock.calls.map(([x]) => x)).toEqual([22, 22]);
  ripples.advance(600);
  ripples.render(ctx, SOURCES, () => 0);
  expect(spies.ellipse).toHaveBeenCalledTimes(2);
});

it('keeps the same phase and position for surviving reflection strokes', () => {
  const water = new WaterReflection(MIRROR);
  const strokes = (layers: number) => {
    const { ctx, spies } = fakeContext();
    water.streak(ctx, 100, 96, 4, '#fff', 0.4, 10, 1, layers);
    return spies.fillRect.mock.calls;
  };
  const full = strokes(2);
  expect(full).toHaveLength(8);
  expect(strokes(1)).toEqual(full.filter((_, i) => i % 2 === 0));
  expect(strokes(0)).toEqual(full.filter((_, i) => i % 4 === 0));
});
