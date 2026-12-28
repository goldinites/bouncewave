import { afterEach, expect, it, vi } from 'vitest';
import { SpriteSet } from '@/scenes/assets/SpriteSet';
import { fakeContext } from '../helpers/fakeContext';

afterEach(() => {
  vi.restoreAllMocks();
});

function setup() {
  const paint = vi.fn();
  const sprites = new SpriteSet(['red', 'blue', 'red'] as const, {
    width: 20,
    height: 30,
    pivotX: 6,
    pivotY: 12,
    paint,
  });
  return { sprites, paint, ...fakeContext() };
}

it('shares each variant across positions and poses and releases old pixels at a new scale', () => {
  const { sprites, paint, ctx, spies } = setup();
  const offscreen = fakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(offscreen.ctx);
  sprites.prepare(1);
  sprites.prepare(1);
  expect(paint).toHaveBeenCalledTimes(2);
  expect(offscreen.spies.translate).toHaveBeenCalledWith(6, 12);
  expect(sprites.cacheBytes).toBe(20 * 30 * 4 * 2);
  sprites.draw(ctx, 'red', 12, 34);
  sprites.draw(ctx, 'blue', 14, 36);
  sprites.draw(ctx, 'red', 20, 40, 0.5, 1.2);
  const first = spies.drawImage.mock.calls[0][0] as HTMLCanvasElement;
  expect(spies.drawImage.mock.calls[1][0]).not.toBe(first);
  expect(spies.drawImage.mock.calls[2][0]).toBe(first);
  expect(spies.drawImage.mock.calls[2].slice(1)).toEqual([-3, -6, 10, 15]);
  expect(spies.rotate).toHaveBeenLastCalledWith(1.2);
  expect(paint).toHaveBeenCalledTimes(2);
  sprites.prepare(2);
  expect(first.width).toBe(0);
  expect(sprites.cacheBytes).toBe(40 * 60 * 4 * 2);
  expect(offscreen.spies.scale).toHaveBeenLastCalledWith(2, 2);
  sprites.releaseCache();
  expect(sprites.cacheBytes).toBe(0);
  sprites.prepare(2);
  expect(paint).toHaveBeenCalledTimes(6);
});

it('paints at the same pivot directly when offscreen canvases are unavailable', () => {
  const { sprites, ctx, spies, paint } = setup();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  sprites.prepare(1);
  sprites.draw(ctx, 'blue', 21, 30, 1.5, 0.7);
  expect(sprites.cacheBytes).toBe(0);
  expect(spies.translate).toHaveBeenCalledWith(21, 30);
  expect(spies.rotate).toHaveBeenCalledWith(0.7);
  expect(spies.scale).toHaveBeenCalledWith(1.5, 1.5);
  expect(paint.mock.calls[0][0]).toBe(ctx);
  expect(paint.mock.calls[0][1]).toBe('blue');
  expect(spies.drawImage).not.toHaveBeenCalled();
  expect(spies.restore).toHaveBeenCalledOnce();
});
