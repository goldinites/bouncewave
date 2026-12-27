import { afterEach, expect, it, vi } from 'vitest';
import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { SceneLighting } from '@/scenes/SceneLighting';
import { SvgPart, SvgParts } from '@/scenes/SvgParts';
import { OnsenBackground } from '@/render/backgrounds/OnsenBackground';
import { fakeContext } from './helpers/fakeContext';

afterEach(() => vi.restoreAllMocks());

const source = (groups: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -3 20 10">${groups}</svg>`;

it('shares paths between placements, maps the viewBox and inherits paint through groups', () => {
  const scene = new SvgParts(
    source(
      '<g id="arch" fill="currentColor"><g stroke="#eeeeee" stroke-width="2"><path d="M1 1L4 2L5 3Z"/></g></g>',
    ),
  );
  const { ctx, spies } = fakeContext();
  const arch = scene.part('arch');
  arch.fit(ctx, 2, 4, 40, 30);
  expect(spies.transform.mock.calls[0]).toEqual([2, 0, 0, 3, 10, 13]);
  arch.draw(ctx, 9, 12, '#ff5533');
  expect(spies.translate).toHaveBeenCalledWith(9, 12);
  expect(spies.fill.mock.calls[0][0]).toBe(spies.fill.mock.calls[1][0]);
  expect(spies.stroke.mock.calls[1][0]).toBe(spies.fill.mock.calls[0][0]);
  expect(ctx.fillStyle).toBe('#ff5533');
  expect(ctx.strokeStyle).toBe('#eeeeee');
  expect(ctx.lineWidth).toBe(2);
  expect(spies.restore.mock.calls.length).toBe(spies.save.mock.calls.length);
  expect(() => scene.part('missing')).toThrow('missing');
});

it('parses the three bundled resources once per resort across turns, zoom and eviction', () => {
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString');
  const scene = new OnsenBackground();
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
  const facade = vi.spyOn(SvgPart.prototype, 'fit');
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
  expect(parse.mock.calls.filter(([, mode]) => mode === 'image/svg+xml')).toHaveLength(3);
});

it.each([
  ['<svg viewBox="0 0 0 1"/>', 'viewBox'],
  [source('<g><circle r="2"/></g>'), 'unique'],
  [source('<g id="a"><circle r="1"/></g><g id="a"/>'), 'unique'],
  [source('<g id="a"><image href="x"/></g>'), 'Unsupported'],
  [source('<g id="a"><rect width="bad" height="1"/></g>'), 'width'],
  [source('<g id="a"><path/></g>'), 'Empty'],
  [source('<g id="a" style="fill:red"><circle r="1"/></g>'), 'presentation'],
])('rejects unusable scene art %s', (svg, reason) => {
  expect(() => new SvgParts(svg)).toThrow(reason);
});
