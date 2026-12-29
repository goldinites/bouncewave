import { describe, expect, it } from 'vitest';
import { AdaptiveResolution } from '@/render/pipeline/AdaptiveResolution';

/**
 * Feeds `ms` worth of frames; `frameMs` is a fixed frame time or a device model giving the frame
 * time at the current pixel ratio. Returns how many times the ratio changed.
 */
const run = (
  resolution: AdaptiveResolution,
  frameMs: number | ((ratio: number) => number),
  ms: number,
): number => {
  let changes = 0;
  for (let t = 0; t < ms;) {
    const frame = typeof frameMs === 'number' ? frameMs : frameMs(resolution.pixelRatio);
    if (resolution.tick(frame)) changes++;
    t += frame;
  }
  return changes;
};

const WARMUP = 2000;

describe('AdaptiveResolution', () => {
  it('starts at the sharpest ratio and goes down in steps to the floor', () => {
    const resolution = new AdaptiveResolution(2, 0.75);
    expect(resolution.pixelRatio).toBe(2);

    // Frame time follows the pixel count, but stays slow even at the floor
    const ratios = [resolution.pixelRatio];
    for (let i = 0; i < 20; i++) {
      run(resolution, (ratio) => 40 * ratio * ratio, 1000);
      if (resolution.pixelRatio !== ratios[ratios.length - 1]) ratios.push(resolution.pixelRatio);
    }

    expect(ratios[ratios.length - 1]).toBe(0.75);
    for (let i = 1; i < ratios.length; i++) {
      expect(ratios[i]).toBeLessThan(ratios[i - 1]);
    }
  });

  it('is at its best (and draws the bloom) only until frames run slow', () => {
    const resolution = new AdaptiveResolution(2, 0.75);
    expect(resolution.isAtBest).toBe(true);
    run(resolution, 30, WARMUP + 1500);
    expect(resolution.isAtBest).toBe(false);
  });

  it('keeps a display with no headroom to adapt at a fixed ratio', () => {
    const resolution = new AdaptiveResolution(0.75, 0.75);
    expect(run(resolution, 40, 10000)).toBe(0);
    expect(resolution.pixelRatio).toBe(0.75);
  });

  it('ignores slow frames during the warm-up and long hitches', () => {
    const resolution = new AdaptiveResolution(2);
    expect(run(resolution, 40, WARMUP - 100)).toBe(0);
    expect(resolution.tick(500)).toBe(false);
    expect(resolution.pixelRatio).toBe(2);
  });

  it('does nothing while frames are fast', () => {
    const resolution = new AdaptiveResolution(2);
    expect(run(resolution, 16.7, 20000)).toBe(0);
    expect(resolution.pixelRatio).toBe(2);
  });

  it('undoes a step down that did not make frames faster (e.g. a 30 fps cap)', () => {
    const resolution = new AdaptiveResolution(2);
    run(resolution, 33.3, WARMUP + 1000);
    expect(resolution.pixelRatio).toBeLessThan(2);

    run(resolution, 33.3, 1000);
    expect(resolution.pixelRatio).toBe(2);

    // And stays put for a while instead of trying again at once
    expect(run(resolution, 33.3, 10000)).toBe(0);
  });

  it('steps back up after frames have been fast for a while', () => {
    const resolution = new AdaptiveResolution(2);
    run(resolution, 30, WARMUP + 1000);
    const lowered = resolution.pixelRatio;
    expect(lowered).toBeLessThan(2);

    run(resolution, 16, 5000);
    expect(resolution.pixelRatio).toBe(lowered);

    run(resolution, 16, 5000);
    expect(resolution.pixelRatio).toBe(2);
  });

  it('does not retry a ratio that was too slow right after stepping up to it', () => {
    // Too slow at the sharpest ratio, comfortable one step down
    const device = (ratio: number) => (ratio > 1.8 ? 24 : 16);
    const resolution = new AdaptiveResolution(2);

    // Down, back up after a calm spell, down again for good
    expect(run(resolution, device, 60000)).toBe(3);
    expect(resolution.pixelRatio).toBeCloseTo(1.6);
  });
});

describe('repeated long frames', () => {
  // Pair each stall with a short interval to keep the mean at exactly 20 ms.
  function sample(q: AdaptiveResolution, count: number, scene?: string, longMs = 30) {
    for (let i = 0; i < 25; i++) {
      const interval = i < count ? longMs : 20;
      q.tick(interval, scene);
      q.tick(40 - interval, scene);
    }
  }

  it('requires two consecutive windows with eight intervals strictly above 25 ms', () => {
    const q = new AdaptiveResolution(2);
    run(q, 10, WARMUP - 10);
    sample(q, 8);
    sample(q, 7);
    sample(q, 8);
    sample(q, 8, undefined, 25);
    sample(q, 8);
    expect(q.pixelRatio).toBe(2);
    sample(q, 8);
    expect(q.pixelRatio).toBeCloseTo(1.6);
    sample(q, 3);
    expect(q.pixelRatio).toBeCloseTo(1.6);
  });

  it('undoes ineffective changes and locks adaptation on persistent stalls', () => {
    const q = new AdaptiveResolution(2);
    run(q, 10, WARMUP - 10);
    sample(q, 8);
    sample(q, 8);
    expect(q.isAtBest).toBe(false);
    for (let i = 0; i < 5; i++) {
      sample(q, 8);
      expect(q.isAtBest).toBe(true);
    }
  });

  it('starts fresh on scene changes and tries detail before resolution', () => {
    const q = new AdaptiveResolution(2);
    run(q, 10, WARMUP - 10);
    sample(q, 8);
    sample(q, 8, 'monkeyLeague');
    sample(q, 8, 'monkeyLeague');
    for (let i = 0; i < 20; i++) q.tick(20, 'monkeyLeague');
    sample(q, 2, 'monkeyLeague');
    expect(q.detailReduction).toBe(1);
    expect(q.isAtBest).toBe(true);
  });

  it('waits for confirmation after recovery and avoids retrying a failed upgrade', () => {
    const q = new AdaptiveResolution(2);
    run(q, 10, WARMUP - 10);
    sample(q, 8);
    sample(q, 8);
    run(q, 16, 7000);
    expect(q.isAtBest).toBe(false);
    run(q, 16, 1064);
    expect(q.isAtBest).toBe(true);
    sample(q, 8);
    expect(q.isAtBest).toBe(true);
    sample(q, 8);
    expect(q.isAtBest).toBe(false);
    expect(run(q, 16, 10000)).toBe(0);
  });
});

describe('adaptive background detail', () => {
  function feed(q: AdaptiveResolution, frameMs: number, ms: number) {
    for (let t = 0; t < ms; t += frameMs) q.tick(frameMs, 'monkeyLeague');
  }
  it('fades two stages without resizing, then restores detail only after sustained headroom', () => {
    const q = new AdaptiveResolution(2);
    feed(q, 25, 3000);
    feed(q, 25, 175);
    expect(q.detailReduction).toBeCloseTo(0.5);
    feed(q, 25, 200);
    expect(q.detailReduction).toBe(1);
    feed(q, 22, 1012);
    feed(q, 20, 400);
    expect(q.detailReduction).toBe(2);
    expect(q.pixelRatio).toBe(2);
    expect(q.isAtBest).toBe(true);
    feed(q, 16, 7500);
    expect(q.detailReduction).toBe(2);
    feed(q, 16, 1200);
    expect(q.detailReduction).toBe(1);
    feed(q, 16, 9000);
    expect(q.detailReduction).toBe(0);
  });
  it('restores ineffective detail and resolution trials on a capped display', () => {
    const q = new AdaptiveResolution(2);
    let resized = 0;
    for (let t = 0; t < 20000; t += 32) if (q.tick(32, 'monkeyLeague')) resized++;
    expect(resized).toBe(2);
    expect(q.pixelRatio).toBe(2);
    expect(q.detailReduction).toBe(0);
  });
  it('keeps useful detail savings while resolution falls and recovers first', () => {
    const q = new AdaptiveResolution(2);
    feed(q, 40, 3400);
    feed(q, 32, 1440);
    feed(q, 25, 1100);
    expect(q.pixelRatio).toBeCloseTo(1.6);
    expect(q.detailReduction).toBe(2);
    feed(q, 16, 8500);
    expect(q.pixelRatio).toBe(2);
    expect(q.detailReduction).toBe(2);
  });
  it('does not alternate forever when restoring the last detail level overloads the scene', () => {
    const q = new AdaptiveResolution(2);
    let changes = 0,
      previous = 0;
    for (let t = 0; t < 60000;) {
      const frame = q.detailReduction < 1 ? 25 : 16;
      q.tick(frame, 'monkeyLeague');
      if (Number.isInteger(q.detailReduction) && q.detailReduction !== previous) {
        previous = q.detailReduction;
        changes++;
      }
      t += frame;
    }
    expect(changes).toBe(3);
    expect(q.detailReduction).toBe(1);
  });
  it('discards the previous scene trial and rejects isolated stalls', () => {
    const q = new AdaptiveResolution(2);
    feed(q, 25, 3400);
    expect(q.detailReduction).toBe(1);
    q.tick(16);
    expect(q.detailReduction).toBe(0);
    feed(q, 16, 5000);
    q.tick(800, 'monkeyLeague');
    feed(q, 16, 2000);
    expect(q.detailReduction).toBe(0);
    expect(q.pixelRatio).toBe(2);
  });
});
