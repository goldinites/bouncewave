import { expect, it, vi } from 'vitest';
import { MonkeyLeagueWeather } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeagueWeather';
import { makePlan } from '@/render/backgrounds/quick/monkeyLeague/MonkeyLeaguePlan';
import { seededRandom } from '@/shared/random';
import { fakeContext } from '../helpers/fakeContext';

it('paints the same aurora incrementally, dropping unfinished work on eviction', () => {
  const { ctx, spies } = fakeContext();
  spies.createLinearGradient.mockReturnValue({ addColorStop: vi.fn() });
  vi.stubGlobal(
    'Path2D',
    class {
      moveTo() {}
    },
  );
  const canvases = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(ctx as unknown as RenderingContext);
  const weather = new MonkeyLeagueWeather();
  try {
    const plan = makePlan(false, seededRandom(42));
    weather.prepare(plan);
    const batch = spies.fillRect.mock.calls.length;
    expect(batch).toBeGreaterThan(0);
    expect(weather.cacheBytes).toBeGreaterThan(0);
    weather.release();
    expect(weather.cacheBytes).toBe(0);
    spies.setTransform.mockClear();
    for (let i = 0; i < 200; i++) weather.prepare(plan);
    const gradual = spies.setTransform.mock.calls.slice();
    expect(gradual.length).toBeGreaterThan(batch);
    weather.prepare(plan, true);
    expect(spies.setTransform).toHaveBeenCalledTimes(gradual.length);
    weather.release();
    spies.setTransform.mockClear();
    weather.prepare(plan, true);
    expect(spies.setTransform.mock.calls).toEqual(gradual);
  } finally {
    weather.release();
    canvases.mockRestore();
    vi.unstubAllGlobals();
  }
});
