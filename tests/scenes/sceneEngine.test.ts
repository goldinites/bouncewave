import { describe, expect, it, vi } from 'vitest';
import { SceneEngine } from '@/scenes/SceneEngine';
import { SceneId } from '@/shared/scenes';
import { fakeContext } from '../helpers/fakeContext';

function source(scene: SceneId) {
  const instance = {
    scene,
    overlayTint: 0.1,
    render: vi.fn(),
    releaseCache: vi.fn(),
    prepareNext: vi.fn(),
    resume: vi.fn(),
  };
  return { scene, instance, create: vi.fn(() => instance) };
}

describe('scene lifetime', () => {
  it('keeps the previous channel warm, releases the oldest and reuses its layout', () => {
    const a = source('monkeyLeague');
    const b = source('cathedralRave');
    const c = source('neonCity');
    const engine = new SceneEngine([a, b, c]);
    engine.show(0, 0, 0);
    engine.show(1, 0.1, 0.1);
    expect(engine.show(0, 1.1, 0.1)).toBe(a.instance);
    expect(a.instance.resume).toHaveBeenCalledWith(1);
    expect(a.instance.releaseCache).not.toHaveBeenCalled();
    expect(b.instance.releaseCache).not.toHaveBeenCalled();
    engine.show(2, 1.2, 0.1);
    expect(b.instance.releaseCache).toHaveBeenCalledOnce();
    expect(engine.show(1, 2, 0.1)).toBe(b.instance);
    expect(b.create).toHaveBeenCalledOnce();
    expect(a.instance.releaseCache).toHaveBeenCalledOnce();
    engine.dispose();
    engine.dispose();
    expect(c.instance.releaseCache).toHaveBeenCalledOnce();
    expect(b.instance.releaseCache).toHaveBeenCalledTimes(2);
  });

  it('builds in the spare slot and releases an interrupted preparation', () => {
    const a = source('monkeyLeague');
    const b = source('cathedralRave');
    const c = source('neonCity');
    const engine = new SceneEngine([a, b, c]);
    const { ctx } = fakeContext();
    engine.show(0, 0, 0);
    engine.prepare(1, ctx, false);
    engine.prepare(1, ctx, true);
    expect(b.create).toHaveBeenCalledOnce();
    expect(b.instance.prepareNext.mock.lastCall?.[0]).toBe(ctx);
    expect(b.instance.prepareNext.mock.lastCall?.[1]).toBe(true);
    expect(engine.visible).toBe(a.instance);
    engine.prepare(2, ctx, true);
    expect(b.instance.releaseCache).toHaveBeenCalledOnce();
    engine.show(2, 1, 0.1);
    expect(c.instance.releaseCache).not.toHaveBeenCalled();
    expect(c.instance.resume).not.toHaveBeenCalled();
    engine.hide();
    expect(engine.visible).toBeUndefined();
    engine.show(2, 12, 0.1);
    expect(c.instance.resume).toHaveBeenCalledWith(10.9);
    expect(c.instance.releaseCache).not.toHaveBeenCalled();
  });
});
