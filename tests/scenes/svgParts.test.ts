import { afterEach, expect, it, vi } from 'vitest';
import { SvgParts } from '@/scenes/assets/SvgParts';
import { fakeContext } from '../helpers/fakeContext';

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

it('reuses the same parsed paths at different sizes and on fresh canvases', () => {
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString');
  const scene = new SvgParts(source('<g id="arch"><path d="M0 0H4V4Z"/></g>'));
  const first = fakeContext();
  const second = fakeContext();
  scene.part('arch').fit(first.ctx, 0, 0, 40, 20);
  scene.part('arch').fit(second.ctx, 0, 0, 80, 40);
  expect(second.spies.fill.mock.calls[0][0]).toBe(first.spies.fill.mock.calls[0][0]);
  expect(parse.mock.calls.filter(([, mode]) => mode === 'image/svg+xml')).toHaveLength(1);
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
