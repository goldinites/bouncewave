import { describe, expect, it } from 'vitest';
import { FrameLog } from '@/debug/performance/FrameLog';
import { frameStats } from '@/debug/performance/FramePanel';

const menu = { scene: 'monkeyLeague', menu: true, portrait: false, ratio: 2 };

describe('frame diagnostics', () => {
  it('uses the display rate and counts missed slots, not slow callbacks', () => {
    const intervals = [50, 1000 / 60, 1000 / 60];
    expect(frameStats(intervals, 60)).toEqual({
      p50: 1000 / 60,
      p95: 50,
      p99: 50,
      missedPercent: 40,
    });
    expect(frameStats(intervals, 120).missedPercent).toBe(70);
    expect(intervals[0]).toBe(50);
    const times = Array.from({ length: 100 }, (_, i) => 100 - i);
    expect(frameStats(times, 60)).toMatchObject({ p50: 50, p95: 95, p99: 99 });
  });
  it('charges transitions to the submitted frame and keeps them outside steady intervals', () => {
    const log = new FrameLog();
    log.record({ ...menu, time: 0 });
    log.record({ ...menu, time: 81 });
    log.record({ ...menu, time: 97, menu: false, portrait: true, ratio: 1.6 });
    log.record({ ...menu, time: 151, scene: 'dojo' });
    log.record({ ...menu, time: 170 });
    log.record({ ...menu, time: 195 });
    expect(log.segments).toMatchObject([
      { events: ['first'], transitionMs: 81, intervals: [16] },
      { events: ['turn', 'scale', 'mode'], transitionMs: 54, intervals: [] },
      { events: ['first', 'turn', 'scale', 'mode'], transitionMs: 19 },
      { events: ['return'], transitionMs: 25 },
    ]);
  });
  it('excludes time in the background and starts fresh on reset', () => {
    const log = new FrameLog();
    log.record({ ...menu, time: 1 });
    log.record({ ...menu, time: 21 });
    log.interrupt();
    log.record({ ...menu, time: 9021 });
    log.record({ ...menu, time: 9041 });
    expect(log.segments).toMatchObject([
      { intervals: [] },
      { events: ['resume'], transitionMs: 20 },
    ]);
    log.reset();
    log.record({ ...menu, time: 9500 });
    expect(log.segments).toMatchObject([{ events: ['first'] }]);
  });
});
