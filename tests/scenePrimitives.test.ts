import { expect, it, vi } from 'vitest';
import { paintBoulder, paintLantern, paintWindow } from '@/scenes/ScenePrimitives';
import { fakeContext } from './helpers/fakeContext';

function canvas() {
  const { ctx, spies } = fakeContext();
  const stops = vi.fn();
  spies.createLinearGradient.mockReturnValue({ addColorStop: stops });
  spies.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
  return { ctx, spies, stops };
}

it('paints the scene occupant only behind a lit window and before the ledge', () => {
  const { ctx, spies } = canvas();
  const style = {
    dark: '#222222',
    curtainShade: '#000000',
    screen: '#333333',
    screenShade: '#444444',
    ledge: '#555555',
  };
  const pane = { x: 10, y: 15, w: 30, h: 20, curtain: '#eeeeee', guest: 7 };
  const occupant = vi.fn();
  for (const kind of ['dark', 'tv', 'lit'] as const)
    paintWindow(ctx, { ...pane, kind }, style, occupant);
  expect(occupant).toHaveBeenCalledOnce();
  expect(occupant.mock.calls[0][1].guest).toBe(7);
  expect(spies.fillRect).toHaveBeenLastCalledWith(9, 35, 32, 1.5);
  expect(occupant.mock.invocationCallOrder[0]).toBeLessThan(
    spies.fillRect.mock.invocationCallOrder[spies.fillRect.mock.calls.length - 1],
  );
});

it('keeps the rock outline when adding a snow cap, rim light and icicles', () => {
  const { ctx, spies } = canvas();
  const stone = { x: 30, y: 20, rw: 12, rh: 10, icicles: [25, 5], drift: false };
  const style = {
    base: '#112233',
    shadow: '#001122',
    facets: ['#112244', '#152235'],
    rimSide: 1,
  } as const;
  paintBoulder(ctx, stone, style);
  expect(spies.ellipse).not.toHaveBeenCalled();
  const outline = spies.bezierCurveTo.mock.calls.slice();
  ctx.globalAlpha = 0.4;
  paintBoulder(
    ctx,
    stone,
    { ...style, snow: { base: '#cccccc', shade: '#bbbbbb', light: '#ffffff' } },
    '#ffaa55',
  );
  expect(spies.bezierCurveTo.mock.calls.slice(2)).toEqual(outline);
  expect(spies.ellipse).toHaveBeenCalledTimes(3);
  expect(spies.createRadialGradient).toHaveBeenCalledOnce();
  expect(ctx.globalAlpha).toBe(0.4);
});

it('applies the lantern radius and the supplied paper gradient', () => {
  const { ctx, spies, stops } = canvas();
  paintLantern(ctx, 12, 25, 5, {
    glow: '#ffeecc',
    caps: '#110000',
    frame: '#330000',
    paper: ['#ff0000', '#ffaa00', '#ff0000'],
    ribs: '#332211',
  });
  expect(stops.mock.calls).toEqual([
    [0, '#ff0000'],
    [0.5, '#ffaa00'],
    [1, '#ff0000'],
  ]);
  expect(spies.ellipse.mock.calls[0].slice(0, 3)).toEqual([12, 25, 5]);
  expect(spies.ellipse.mock.calls[0][3]).toBeCloseTo(6.9);
});
