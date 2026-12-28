import { expect, it, vi } from 'vitest';
import { FallingParticles } from '@/scenes/effects/FallingParticles';
import { sceneLayout } from '@/scenes/SceneLayers';
import { fakeContext } from '../helpers/fakeContext';

const PLANE = {
  count: 1,
  fall: [0.1, 0.3],
  size: [2, 6],
  wind: -0.1,
  heatGain: 0.5,
  top: -0.05,
  bottom: 1.05,
  shift: 0.3,
  sway: { amplitude: 4, rate: 1, phase: 0 },
} as const;

it('projects the same particle with wind, heat, sway and the camera offset in either orientation', () => {
  const { ctx } = fakeContext();
  const draw = vi.fn();
  const plane = new FallingParticles(PLANE, draw, () => 0.5);
  plane.advance(1, 1);
  plane.render(ctx, sceneLayout(false, 10), -10, Math.PI / 2);
  plane.render(ctx, sceneLayout(true, 10), -5, 0);
  expect(draw.mock.calls[0][0]).toBe(ctx);
  expect(draw.mock.calls[0].slice(1)).toEqual([322, 400, 4]);
  expect(draw.mock.calls[1].slice(1)).toEqual([203, 640, 4]);
});

it('recycles every crossing in a single step without more randomness', () => {
  const { ctx } = fakeContext();
  const draw = vi.fn();
  const random = vi.fn(() => 0.5);
  const plane = new FallingParticles({ ...PLANE, count: 2 }, draw, random);
  plane.advance(15, 0);
  plane.render(ctx, sceneLayout(false, 0), 0, 0);
  expect(random).toHaveBeenCalledTimes(8);
  expect(draw).toHaveBeenCalledTimes(2);
  // y = 3.5 crosses three spans of 1.1. The wind moves x by -1.5 and recycling adds 0.9.
  for (const [, x, y, size] of draw.mock.calls) {
    expect(x).toBeCloseTo(720);
    expect(y).toBeCloseTo(100);
    expect(size).toBe(4);
  }
});

it('wraps horizontal drift independently of the vertical lifetime', () => {
  const { ctx } = fakeContext();
  const draw = vi.fn();
  const plane = new FallingParticles({ ...PLANE, wind: 0.75 }, draw, () => 0.5);
  plane.advance(1, 0);
  plane.render(ctx, sceneLayout(false, 0), 0, 0);
  expect(draw.mock.calls[0].slice(1)).toEqual([200, 350, 4]);
});
