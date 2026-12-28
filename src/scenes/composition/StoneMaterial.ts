import { mixHexColors } from '@/shared/math';
import { seededRandom } from '@/shared/random';

export interface StoneMaterial {
  base: string;
  shadow: string;
  facets: readonly [string, string];
  rimSide: -1 | 1;
  /** Omit grain for smooth facets. Density is measured in flecks per square scene pixel. */
  grain?: { seed: number; density: number; color: string };
  snow?: { base: string; shade: string; light: string };
}

interface Bounds {
  x: number;
  y: number;
  rw: number;
  rh: number;
}

/** Fill the current stone path while preparing the static layer. */
export function fillStone(g: CanvasRenderingContext2D, bounds: Bounds, palette: StoneMaterial) {
  const { x, y, rw, rh } = bounds;
  const shade = g.createLinearGradient(0, y - rh, 0, y + rh * 0.4);
  shade.addColorStop(0, mixHexColors(palette.base, '#ffffff', 0.08));
  shade.addColorStop(1, palette.shadow);
  g.fillStyle = shade;
  g.fill();
  const { grain } = palette;
  if (!grain) return;

  // Anchor the texture to the stone so moving it or rebuilding a layer preserves its grain.
  const random = seededRandom(grain.seed);
  const count = Math.floor(2 * rw * rh * 1.3 * grain.density);
  g.save();
  g.clip();
  g.fillStyle = grain.color;
  for (let i = 0; i < count; i++) {
    g.fillRect(x - rw + random() * 2 * rw, y - rh + random() * 1.3 * rh, 1, 1);
  }
  g.restore();
}
