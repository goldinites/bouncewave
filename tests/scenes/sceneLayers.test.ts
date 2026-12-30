import { describe, expect, it, vi } from 'vitest';
import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { SceneLayers, sceneLayout } from '@/scenes/SceneLayers';
import { fakeContext } from '../helpers/fakeContext';

const layout = (portrait: boolean) => sceneLayout(portrait, 20);
const view = { DRIFT: 8, DRIFT_RATE: 1, LEAN: 12, EASE: 1 };
const frame = () => ({
  ctx: fakeContext().ctx,
  spectrum: new AudioSpectrum(),
  time: 0,
  pulse: 0,
  climax: 0,
  celebration: 0,
  laserIntensity: 1,
  isRotated: false,
});

describe('SceneLayers', () => {
  it('refreshes only the distant group at 30 Hz and immediately after invalidation', () => {
    const target = fakeContext();
    const back = fakeContext();
    const output = document.createElement('canvas');
    Object.defineProperty(target.ctx, 'canvas', { value: output });
    const canvases = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(function (this: HTMLCanvasElement) {
        Object.defineProperty(back.ctx, 'canvas', { value: this, configurable: true });
        return back.ctx as unknown as RenderingContext;
      });
    const sky = { depth: 0, animate: vi.fn() };
    const fog = { depth: 1, animate: vi.fn() };
    const front = { depth: 2, animate: vi.fn() };
    const layers = new SceneLayers(layout, view, [sky, fog, front], undefined, {
      through: fog,
      fps: 30,
    });
    const draw = { ...frame(), ctx: target.ctx, cacheBackdrop: true };
    try {
      for (let i = 0; i < 60; i++) layers.render({ ...draw, time: i / 60 });
      expect(sky.animate).toHaveBeenCalledTimes(30);
      expect(fog.animate).toHaveBeenCalledTimes(30);
      expect(front.animate).toHaveBeenCalledTimes(60);
      expect(front.animate.mock.lastCall?.[0].ctx).toBe(target.ctx);
      expect(sky.animate.mock.lastCall?.[0].ctx).toBe(back.ctx);
      expect(target.spies.drawImage).toHaveBeenCalledTimes(60);
      layers.invalidateBackdrop();
      layers.render({ ...draw, time: 59 / 60 });
      expect(sky.animate).toHaveBeenCalledTimes(31);
      layers.render(draw);
      expect(sky.animate).toHaveBeenCalledTimes(32);
      output.width = 377;
      layers.render(draw);
      expect(layers.cacheBytes).toBe(377 * output.height * 4);
      expect(sky.animate).toHaveBeenCalledTimes(33);
      const old = back.ctx.canvas;
      layers.render({ ...draw, isRotated: true });
      expect(old.width).toBe(0);
      expect(sky.animate).toHaveBeenCalledTimes(34);
      layers.render({ ...draw, isRotated: true, cacheBackdrop: false });
      expect(sky.animate.mock.lastCall?.[0].ctx).toBe(target.ctx);
      expect(layers.cacheBytes).toBe(0);
      layers.releaseCache();
      expect(layers.cacheBytes).toBe(0);
    } finally {
      canvases.mockRestore();
    }
  });

  it('draws every layer directly when the backdrop canvas is unavailable', () => {
    const { ctx } = fakeContext();
    Object.defineProperty(ctx, 'canvas', { value: document.createElement('canvas') });
    const canvases = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sky = { depth: 0, animate: vi.fn() };
    const layers = new SceneLayers(layout, view, [sky], undefined, { through: sky, fps: 30 });
    try {
      layers.render({ ...frame(), ctx, cacheBackdrop: true });
      expect(sky.animate.mock.lastCall?.[0].ctx).toBe(ctx);
      expect(layers.cacheBytes).toBe(0);
    } finally {
      canvases.mockRestore();
    }
  });

  it('keeps paint order independent of depth and stays within the margins', () => {
    const offsets: number[] = [];
    const layers = new SceneLayers(
      layout,
      view,
      [2, 0, 0.5].map((depth) => ({
        depth,
        animate: (_, __, x) => {
          offsets.push(x);
        },
      })),
    );
    layers.advance(Math.log(2), { drawX: 800, drawY: 0 });
    layers.render({ ...frame(), time: Math.PI / 2 });
    expect(offsets).toEqual([0, -20, -13]);
  });

  it('turns the gaze with the phone and eases back when the ball is hidden', () => {
    const layers = new SceneLayers(layout, view, []);
    layers.advance(Math.log(2), { drawX: 800, drawY: 0 });
    layers.render(frame());
    expect([layers.focusX, layers.focusY, layers.offset(1)]).toEqual([600, 125, -14]);
    layers.render({ ...frame(), isRotated: true });
    expect([layers.focusX, layers.focusY]).toEqual([125, 200]);
    layers.advance(Math.log(2), null);
    layers.render({ ...frame(), isRotated: true });
    expect([layers.focusX, layers.focusY, layers.offset(1)]).toEqual([187.5, 300, -17]);
  });

  it('keeps prewarmed planes and sprites across output changes until rotation or eviction', () => {
    const { ctx, spies } = fakeContext();
    const canvases = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as RenderingContext);
    try {
      const bank = { rows: () => [10, 30], paint: vi.fn() };
      const front = { rows: () => [30, 40], paint: vi.fn() };
      const sprites = { prepare: vi.fn(), release: vi.fn() };
      const layers = new SceneLayers(
        layout,
        view,
        [
          { depth: 0, still: bank },
          { depth: 1, still: front },
        ],
        sprites,
      );
      layers.prepare(ctx, false, 1, 1.5);
      const source = layers.cached(bank);
      expect(source?.scale).toBe(1.5);
      expect(front.paint).not.toHaveBeenCalled();
      const draw = { ...frame(), ctx, cacheScale: 1.5 };
      for (const a of [1, 0.75, 1.5]) {
        spies.getTransform.mockReturnValue({ a, b: 0 });
        layers.render(draw);
        expect(layers.cached(bank)).toBe(source);
      }
      expect(bank.paint).toHaveBeenCalledOnce();
      expect(front.paint).toHaveBeenCalledOnce();
      expect(sprites.prepare).toHaveBeenCalledOnce();
      expect(sprites.release).not.toHaveBeenCalled();
      layers.render({ ...draw, isRotated: true });
      expect(source?.canvas.width).toBe(0);
      expect(bank.paint).toHaveBeenCalledTimes(2);
      layers.releaseCache();
      expect(layers.cacheBytes).toBe(0);
      expect(sprites.release).toHaveBeenCalledTimes(2);
    } finally {
      canvases.mockRestore();
    }
  });

  it('rebuilds only the painted rows at the new scale and releases the old pixels', () => {
    const { ctx, spies } = fakeContext();
    const canvases = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as RenderingContext);
    try {
      const still = { rows: () => [10, 30], paint: vi.fn() };
      const layers = new SceneLayers(layout, view, [{ depth: 0, still }]);
      layers.prepare(ctx, false);
      const old = layers.cached(still)?.canvas;
      expect(layers.cacheBytes).toBe(840 * 20 * 4);
      spies.getTransform.mockReturnValue({ a: 0, b: 1.5 });
      layers.prepare(ctx, false);
      layers.prepare(ctx, false);
      expect(old?.width).toBe(0);
      expect(layers.cacheBytes).toBe(1260 * 30 * 4);
      expect(still.paint).toHaveBeenCalledTimes(2);
      layers.releaseCache();
      expect(layers.cacheBytes).toBe(0);
    } finally {
      canvases.mockRestore();
    }
  });
});
