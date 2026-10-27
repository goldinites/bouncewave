import { describe, expect, it, vi } from 'vitest';
import { AudioSpectrum } from '@/render/backgrounds/AudioSpectrum';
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
  it('draws the resort, its signs and its bathers in both orientations', () => {
    const background = new OnsenBackground();

    for (const isRotated of [false, true]) {
      const spies = renderFrame(background, isRotated);
      expect(spies.quadraticCurveTo).toHaveBeenCalled(); // cedars and the spout's water
      expect(spies.strokeText).toHaveBeenCalled(); // the neon, drawn straight without a canvas
      expect(spies.ellipse).toHaveBeenCalled(); // the bathers, boulders and ripples
      expect(spies.rotate).toHaveBeenCalledTimes(isRotated ? 2 : 1); // the stage, the towel
    }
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
    // The splash's drops are arcs of radius 2, as are the air conditioners' fans
    const drops = () =>
      renderFrame(background, false).arc.mock.calls.filter(([, , r]) => r === 2).length;
    const before = drops();

    background.triggerDrop();
    background.advance(0.2, 0, 1, null);
    expect(drops()).toBe(before + 18);

    for (let i = 0; i < 40; i++) background.advance(0.1, 0, 0, null);
    expect(drops()).toBe(before);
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
