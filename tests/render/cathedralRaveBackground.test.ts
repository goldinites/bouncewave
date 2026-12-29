import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CathedralRaveBackground,
  loadCathedralRave,
} from '@/render/backgrounds/quick/cathedralRave/CathedralRaveBackground';
import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { fakeContext } from '../helpers/fakeContext';

beforeAll(loadCathedralRave);
afterEach(() => vi.restoreAllMocks());

function setup() {
  const { ctx, spies } = fakeContext();
  const spectrum = new AudioSpectrum();
  const confetti: number[] = [];
  const dust: number[] = [];
  // Only the final composite needs spies. Keep the thousands of masonry strokes cheap.
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    let target = contexts.get(this);
    if (!target) {
      target = new Proxy(
        {
          canvas: this,
          globalAlpha: 1,
          createLinearGradient: gradient,
          createRadialGradient: gradient,
          getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, inverse: noop }),
          fillRect(this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
            if (this.fillStyle === '#ffcf986e') dust.push(y);
            if (x === -1 && y === -3 && w === 2 && h === 6) confetti.push(y);
          },
        } as unknown as CanvasRenderingContext2D,
        { get: (obj, key) => Reflect.get(obj, key) ?? noop },
      );
      contexts.set(this, target);
    }
    return target;
  });
  const scene = new CathedralRaveBackground();
  const draw = (isRotated = false, detailReduction = 0) => {
    scene.advance(1 / 60);
    scene.render({
      ctx,
      spectrum,
      isRotated,
      time: 3,
      laserIntensity: 1,
      climax: 0,
      celebration: 0,
      pulse: 0.4,
      detailReduction,
    });
    return spies.drawImage.mock.lastCall?.[0] as HTMLCanvasElement;
  };
  return { scene, ctx, draw, spectrum, confetti, dust };
}

describe('Cathedral Rave', () => {
  it('prepares in parts and releases all planes on a turn or eviction', () => {
    const { scene, ctx, draw } = setup();
    expect(scene.cacheBytes).toBe(0);
    scene.prepareNext(ctx, false);
    const partial = scene.cacheBytes;
    expect(partial).toBeGreaterThan(0);
    const wide = draw();
    expect(scene.cacheBytes).toBeGreaterThan(partial);
    expect(wide.width).toBe(800);
    expect(draw()).toBe(wide);
    const tall = draw(true);
    expect(wide.width).toBe(0);
    expect(tall.width).toBe(500);
    scene.releaseCache();
    expect(tall.width).toBe(0);
    expect(scene.cacheBytes).toBe(0);
    expect(draw(true)).not.toBe(tall);
  });
  it('recovers the original output after sustained load without rebuilding the scene', () => {
    const { draw, scene } = setup();
    const composite = draw();
    const full = scene.cacheBytes;
    for (let i = 0; i < 3; i++) draw(false, 2);
    expect(composite.width).toBe(480);
    expect(scene.cacheBytes).toBeLessThan(full);
    for (let i = 0; i < 3; i++) expect(draw()).toBe(composite);
    expect(composite.width).toBe(800);
    expect(scene.cacheBytes).toBe(full);
  });

  it('wraps drifting dust inside the hall after a long skip', () => {
    const { scene, draw, dust } = setup();
    scene.resume(86400);
    draw();
    expect(dust).toHaveLength(94);
    expect(dust.every((y) => y >= 0 && y < 500)).toBe(true);
  });
  it('suppresses victory particles with reduced motion', () => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    vi.spyOn(media, 'matches', 'get').mockReturnValue(true);
    vi.spyOn(window, 'matchMedia').mockReturnValue(media);
    const { scene, draw, confetti } = setup();
    scene.triggerDrop();
    draw();
    expect(confetti).toHaveLength(0);
  });
  it.each([false, true])(
    'keeps all 26 pipes at low detail and clears the victory after time away (portrait %s)',
    (portrait) => {
      const { scene, draw, spectrum, confetti } = setup();
      const bars = vi.spyOn(spectrum, 'getBarLevel');
      scene.triggerDrop();
      draw(portrait, 2);
      expect(new Set(bars.mock.calls.map(([i]) => i)).size).toBe(26);
      expect(confetti.length).toBeGreaterThan(0);
      confetti.length = 0;
      scene.resume(3600);
      draw(portrait, 2);
      expect(confetti).toHaveLength(0);
    },
  );
});
