import { afterEach, expect, it, vi } from 'vitest';
import { SceneLighting } from '@/scenes/effects/SceneLighting';
import { fakeContext } from '../helpers/fakeContext';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup(canPaint = true) {
  const { ctx, spies } = fakeContext();
  const offscreen = fakeContext();
  for (const target of [spies, offscreen.spies]) {
    target.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
    target.measureText.mockReturnValue({ width: 30 });
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    canPaint ? offscreen.ctx : null,
  );
  const lighting = new SceneLighting((size) => `800 ${size}px sans-serif`);
  const glow = lighting.glow('255, 0, 0', 1);
  const sign = (text = 'A', color = '#ffeeaa', size = 12, scale = 1, alpha = 1) =>
    lighting.neonText(ctx, 0, text, 20, 30, size, color, glow, alpha, scale);
  return { lighting, glow, ctx, spies, paint: offscreen.spies, sign };
}

it('shares a glow across pulses and restores the layer blend and opacity', () => {
  const { lighting, glow, ctx, paint, spies } = setup();
  ctx.globalAlpha = 0.6;
  ctx.globalCompositeOperation = 'screen';
  lighting.stamp(ctx, glow, 10, 20, 4, 0, true);
  expect(lighting.cacheBytes).toBe(0);
  lighting.stamp(ctx, glow, 10, 20, 4, 1, true, 2);
  lighting.stamp(ctx, glow, 20, 10, 8, 0.2, false);
  expect(paint.createRadialGradient).toHaveBeenCalledTimes(1);
  expect(spies.drawImage).toHaveBeenNthCalledWith(1, glow.canvas, 6, 12, 8, 16);
  expect(ctx.globalAlpha).toBe(0.6);
  expect(ctx.globalCompositeOperation).toBe('screen');
});

it('repaints a sign only when its pixels change and rebuilds after eviction', () => {
  const { lighting, glow, spies, paint, sign } = setup();
  sign();
  const first = spies.drawImage.mock.calls[0][0] as HTMLCanvasElement;
  const bytes = lighting.cacheBytes;
  expect(bytes).toBe(4 * (first.width * first.height + 64 * 64));
  sign('A', '#ffeeaa', 12, 1, 0.5);
  expect(paint.fillText).toHaveBeenCalledTimes(1);
  sign('B');
  expect(first.width).toBe(0);
  sign('B', '#ffaaee');
  sign('B', '#ffaaee', 16);
  sign('B', '#ffaaee', 16, 2);
  expect(paint.fillText).toHaveBeenCalledTimes(5);
  const oldGlow = glow.canvas;
  lighting.releaseCache();
  expect(oldGlow?.width).toBe(0);
  expect(lighting.cacheBytes).toBe(0);
  sign();
  expect(lighting.cacheBytes).toBe(bytes);
  expect(glow.canvas).not.toBe(oldGlow);
});

it('draws lettering directly until the requested font is ready', () => {
  const { sign, paint, spies } = setup();
  const check = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  vi.stubGlobal('document', {
    createElement: document.createElement.bind(document),
    fonts: { check },
  });
  sign();
  expect(spies.fillText).toHaveBeenCalledOnce();
  expect(paint.fillText).not.toHaveBeenCalled();
  sign();
  sign();
  expect(paint.fillText).toHaveBeenCalledOnce();
});

it('reuses a gradient without a canvas and frees it with the scene', () => {
  const { sign, spies, lighting, glow } = setup(false);
  sign();
  sign();
  expect(spies.createRadialGradient).toHaveBeenCalledOnce();
  expect(spies.fillText).toHaveBeenCalledTimes(2);
  expect(lighting.cacheBytes).toBe(0);
  lighting.releaseCache();
  expect(glow.gradient).toBeNull();
});
