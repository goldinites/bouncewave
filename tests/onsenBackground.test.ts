import { describe, expect, it, vi } from 'vitest';
import { FallingParticles } from '@/scenes/FallingParticles';
import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { OnsenBackground } from '@/render/backgrounds/OnsenBackground';
import { fakeContext } from './helpers/fakeContext';

const renderFrame = (background: OnsenBackground, isRotated: boolean, celebration = 0) => {
  const { ctx, spies } = fakeContext();
  spies.createLinearGradient.mockReturnValue({ addColorStop: vi.fn() });
  spies.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
  const spectrum = new AudioSpectrum();
  spectrum.update(null);
  background.render({
    ctx,
    spectrum,
    pulse: 0.5,
    time: 3,
    isRotated,
    laserIntensity: 1,
    climax: 0,
    celebration,
  });
  return spies;
};

const ball = (drawX: number, drawY: number) => ({ drawX, drawY });

describe('OnsenBackground', () => {
  it('reuses the resort across beats and rebuilds it when the phone turns', () => {
    const { ctx, spies } = fakeContext();
    spies.createLinearGradient.mockReturnValue({ addColorStop: vi.fn() });
    spies.createRadialGradient.mockReturnValue({ addColorStop: vi.fn() });
    spies.measureText.mockReturnValue({ width: 90 });
    const canvases = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as RenderingContext);
    try {
      const resort = new OnsenBackground();
      expect(resort.cacheBytes).toBe(0);
      resort.prepareNext(ctx, false);
      const partial = resort.cacheBytes;
      expect(partial).toBeGreaterThan(0);
      const landscape = renderFrame(resort, false);
      expect(resort.cacheBytes).toBeGreaterThan(partial);
      const sky = landscape.drawImage.mock.calls[0][0] as HTMLCanvasElement;
      const painted = spies.createLinearGradient.mock.calls.length;
      expect(painted).toBeGreaterThan(0);
      resort.advance(1 / 60, 1, 1, ball(720, 180));
      const next = renderFrame(resort, false, 1);
      expect(next.drawImage.mock.calls[0][0]).toBe(sky);
      expect(spies.createLinearGradient).toHaveBeenCalledTimes(painted);

      const portrait = renderFrame(resort, true);
      expect(portrait.drawImage.mock.calls[0][0]).not.toBe(sky);
      expect(sky.width).toBe(0);
      expect(spies.createLinearGradient.mock.calls.length).toBeGreaterThan(painted);
      const portraitSky = portrait.drawImage.mock.calls[0][0] as HTMLCanvasElement;
      resort.releaseCache();
      expect(portraitSky.width).toBe(0);
      expect(resort.cacheBytes).toBe(0);
      renderFrame(resort, true);
      expect(resort.cacheBytes).toBeGreaterThan(0);
    } finally {
      canvases.mockRestore();
    }
  });

  it('draws the resort, its signs and its bathers in both orientations', () => {
    const background = new OnsenBackground();

    for (const isRotated of [false, true]) {
      const spies = renderFrame(background, isRotated);
      expect(spies.quadraticCurveTo).toHaveBeenCalled(); // cedars and the spout's water
      for (const text of ['HOTEL SARU', '猿', 'の', '湯']) {
        expect(spies.strokeText).toHaveBeenCalledWith(text, 0, 0);
      }
      expect(spies.ellipse).toHaveBeenCalled(); // the bathers, boulders and ripples
      expect(spies.rotate.mock.calls.some(([angle]) => angle === Math.PI / 2)).toBe(isRotated);
      expect(spies.fillText).toHaveBeenCalledWith('KŌSEI', expect.any(Number), expect.any(Number));
      expect(spies.fillText).toHaveBeenCalledWith('HOTEL SARU', 0, 18);
    }
  });

  it('drops the small ball into the pool at a goal and resumes the rally', () => {
    const resort = new OnsenBackground();
    const balls = () =>
      renderFrame(resort, false).ellipse.mock.calls.filter(([, , r]) => r === 2.35);
    const start = balls();
    expect(start).toHaveLength(1);
    resort.advance(0.35, 0, 0);
    expect(balls()[0][0]).toBeGreaterThan(start[0][0]);
    resort.onGoal();
    resort.advance(0.7, 0, 0);
    expect(balls()).toHaveLength(0);
    resort.advance(1, 0, 0);
    expect(balls()).toHaveLength(1);
  });

  it("follows the ball with the bathers' eyes", () => {
    const pupils = (x: number) => {
      const background = new OnsenBackground();
      for (let i = 0; i < 120; i++) background.advance(1 / 60, 0, 0, ball(x, 250));
      // The pupils are the dark discs drawn just after the eyes' whites
      const spies = renderFrame(background, false);
      const fills = spies.arc.mock.calls.filter(([, , r]) => r > 0.05 && r < 0.08);
      return fills.reduce((sum, [px]) => sum + px, 0);
    };
    expect(pupils(780)).toBeGreaterThan(pupils(20));
  });

  it('dives the young one on a win and brings it back up, its splash gone', () => {
    const background = new OnsenBackground();
    // The splash's drops are arcs of radius 2.
    const drops = () =>
      renderFrame(background, false).arc.mock.calls.filter(([, , r]) => r === 2).length;
    const before = drops();

    background.triggerDrop();
    background.advance(0.2, 0, 1, null);
    expect(drops()).toBe(before + 18);

    for (let i = 0; i < 40; i++) background.advance(0.1, 0, 0, null);
    expect(drops()).toBe(before);
  });

  it('finishes a dive and the goal reaction while off screen', () => {
    const resort = new OnsenBackground();
    resort.triggerDrop();
    resort.resume(600);
    const frame = renderFrame(resort, false);
    expect(frame.fillText.mock.calls.some(([text]) => text === 'z')).toBe(true);
    expect(frame.ellipse.mock.calls.some(([, , r]) => r === 2.35)).toBe(true);
  });

  it('wakes the sleeper on a goal, and lets it doze off again', () => {
    const background = new OnsenBackground();
    const zs = () =>
      renderFrame(background, false).fillText.mock.calls.filter(([t]) => t === 'z').length;
    expect(zs()).toBe(1);

    background.onGoal();
    background.advance(0.1, 0, 0, null);
    expect(zs()).toBe(0);

    for (let i = 0; i < 40; i++) background.advance(0.1, 0, 0, null);
    expect(zs()).toBe(1);
  });

  it('keeps both snow planes through eviction and a turn without simulating hidden time', () => {
    const resort = new OnsenBackground();
    const render = vi.spyOn(FallingParticles.prototype, 'render');
    const advance = vi.spyOn(FallingParticles.prototype, 'advance');
    try {
      renderFrame(resort, false);
      const [far, near] = render.mock.contexts;
      expect(far).toHaveProperty('count', 48);
      expect(near).toHaveProperty('count', 12);
      resort.releaseCache();
      resort.resume(600);
      expect(advance).not.toHaveBeenCalled();
      resort.advance(1 / 60, 0, 1);
      expect(advance).toHaveBeenCalledTimes(2);
      renderFrame(resort, true);
      expect(render.mock.contexts[2]).toBe(far);
      expect(render.mock.contexts[3]).toBe(near);
    } finally {
      render.mockRestore();
      advance.mockRestore();
    }
  });

  it('keeps the snow and the steam in frame as it advances', () => {
    const background = new OnsenBackground();
    for (let i = 0; i < 1200; i++) background.advance(0.05, i % 8 === 0 ? 1 : 0, 1, null);

    for (const isRotated of [false, true]) {
      const spies = renderFrame(background, isRotated);
      const [width, height] = isRotated ? [500, 800] : [800, 500];
      for (const [x, y] of spies.fillRect.mock.calls) {
        expect(x).toBeGreaterThan(-100);
        expect(x).toBeLessThan(width + 100);
        expect(y).toBeGreaterThan(-100);
        expect(y).toBeLessThan(height + 100);
      }
    }
  });
});
