// The neon night's colors (the concept's light "B")
export const PAL = {
  SKY: ['#080b2e', '#32236a', '#af4688', '#ff916d'],
  HORIZON_GLOW: '#7a2a9a',
  FOREST: '#0c0c24',
  FOREST_BACK: '#1a1840',
  FOREST_SNOW: '#8e8ec8',
  ROCK: '#1e1c3a',
  ROCK_SHADE: '#0c0c1c',
  SNOW: '#9a9ad0',
  SNOW_SHADE: '#50508a',
  SNOW_LIGHT: '#d8c8ff',
  RIM_LIGHT: '#ff6ac0',
  WATER: ['#255277', '#13365a', '#111838', '#090e25'],
  FUR: '#7e7486',
  FUR_DARK: '#4e465a',
  BUILDING: '#14122e',
  PINK: '#ff4fa8',
  CYAN: '#3ff0ff',
  AMBER: '#ffd890',
  WINDOW_WARM: '#ffc070',
} as const;

// The glows' reach in the haze: how far a neon light spreads round itself
export const NEON_GLOW = 1.5;
/** Planes' depths: how far each one follows the view's lean, the near ones most. */
export const DEPTH = {
  SKY: 0.06,
  FOREST: 0.22,
  BANK: 0.45,
  STEAM: 0.55,
  BATHERS: 0.58,
  FRONT: 1.1,
  FLAKES: 1.3,
} as const;
// Margin painted beyond either edge of every plane, so the drift never shows its end, px
export const MARGIN = 40;
export const PISTE = { STEPS: 48, DESCENT: 14, LAMPS: 6 } as const; // samples, seconds, floodlights

export const SIGN_FONT = "'Tektur Variable', 'Yu Gothic', 'Hiragino Sans', 'Meiryo', sans-serif";
export const SIGN_TEXT = 'HOTEL SARU';
export const SIGN_LETTERS = ['猿', 'の', '湯'] as const;
export const SIDES = [-1, 1] as const;
// A repeatable grain for the cached scenery, independent of the order the planes are repainted.
export function grain(index: number) {
  const n = Math.sin(index * 78.233 + 2.71) * 43758.5453;
  return n - Math.floor(n);
}
