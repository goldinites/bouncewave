import { expect, it, vi } from 'vitest';
import { ProgressiveTextures } from '@/scenes/assets/ProgressiveTextures';
import { fakeContext } from '../helpers/fakeContext';

it('keeps partially painted images private and drops unfinished work on eviction', () => {
  const { ctx } = fakeContext();
  const canvases = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(ctx as unknown as RenderingContext);
  const order: number[] = [];
  const textures = new ProgressiveTextures<number>(
    2,
    (width) => ({ width, height: 10 }),
    function* (_, index) {
      order.push(index);
      yield;
      order.push(index);
    },
  );
  try {
    textures.prepare(20);
    expect(textures.get(0)).toBeNull();
    expect(textures.cacheBytes).toBe(800);
    textures.prepare(20);
    const first = textures.get(0);
    expect(first?.width).toBe(20);
    textures.prepare(20);
    expect(textures.get(1)).toBeNull();
    textures.releaseCache();
    expect(first?.width).toBe(0);
    expect(textures.cacheBytes).toBe(0);
    textures.prepare(30, true);
    expect(order).toEqual([0, 0, 1, 0, 0, 1, 1]);
    expect(textures.get(1)?.width).toBe(30);
    expect(textures.cacheBytes).toBe(2400);
  } finally {
    textures.releaseCache();
    canvases.mockRestore();
  }
});
