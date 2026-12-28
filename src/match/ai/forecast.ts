import { Ball, Point } from '@/match/physics/Ball';
import { DifficultyConfig, DIFFICULTY_CONFIGS, DifficultyLevel } from '@/match/ai/difficulty';
import { Physics } from '@/match/physics/Physics';

// Flying a copy of the ball ahead: steps of this many seconds (Physics sub-steps a fast ball on
// its own), and no further ahead than this
const FORECAST = { STEP: 1 / 120, MAX_TIME: 3 } as const;

/** Where a ball is going to cross a vertical line, flown there by the physics. */
export interface Forecast {
  y: number;
  /** Seconds of the ball's own time until it gets there. */
  time: number;
  bounces: number;
}

/**
 * Where `ball` will cross the line `x`, flown ahead on a copy by the same physics that moves
 * it: walls, boosts and spin included, so a curving ball is read as it will curve. No paddle
 * is in the way, so no level's pace matters (only a paddle hit reads it): `config` may be left
 * out. The match's state is left as it was, and the same ball forecasts the same.
 * @param path if given, gets the points the ball flies through on the way, the arrival last
 * @returns null when it is heading away from the line, or won't reach it within MAX_TIME
 */
export function forecastArrival(
  ball: Ball,
  x: number,
  config: DifficultyConfig = DIFFICULTY_CONFIGS[DifficultyLevel.NORMAL],
  path?: Point[],
): Forecast | null {
  const direction = Math.sign(x - ball.x);
  if (direction === 0) return { y: ball.y, time: 0, bounces: 0 };
  if (Math.sign(ball.vx) !== direction) return null;

  const copy = ball.flightCopy();
  path?.push({ x: copy.x, y: copy.y });
  let bounces = 0;
  let time = 0;
  while (time < FORECAST.MAX_TIME) {
    const { x: fromX, y: fromY } = copy;
    const events = Physics.step(copy, [], config, FORECAST.STEP);
    time += FORECAST.STEP;
    bounces += events.filter((event) => event.type === 'wallBounce').length;
    if (path && Math.sign(x - copy.x) === direction) path.push({ x: copy.x, y: copy.y });
    // A post sent it back: it won't get there on this flight
    if (Math.sign(copy.vx) !== direction) return null;

    if (Math.sign(x - copy.x) !== direction) {
      // Between the step's two ends, as far as the line is along it
      const share = (x - fromX) / (copy.x - fromX);
      const y = fromY + (copy.y - fromY) * share;
      path?.push({ x, y });
      return {
        y,
        time: time - FORECAST.STEP * (1 - share),
        bounces,
      };
    }
  }
  return null;
}
