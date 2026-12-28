/** Advance a shared cycle in turns. Skipping hidden time costs a single update. */
export class MotionLoop {
  private progress = 0;

  constructor(private readonly period: number) {
    if (!(period > 0)) throw new RangeError('Expected a positive period in seconds');
  }

  advance(seconds: number, speed = 1): void {
    this.progress = (this.progress + (seconds * speed) / this.period) % 1;
  }

  position(phase: number): number {
    return (this.progress + phase) % 1;
  }
}

/** The sequence sets the brightness at each beat. Offset adjacent lights to make a chase. */
export function lightLevel(
  sequence: readonly [number, ...number[]],
  beat: number,
  offset: number,
): number {
  return sequence[(beat + offset) % sequence.length];
}

export class BeatSequence {
  private previous = 0;
  private index = 0;

  constructor(private readonly thresholds: { ON: number; OFF: number }) {}

  get beat(): number {
    return this.index;
  }

  sample(pulse: number): boolean {
    const hit = pulse > this.thresholds.ON && this.previous <= this.thresholds.OFF;
    this.previous = pulse;
    if (hit) this.index++;
    return hit;
  }

  resume(): void {
    this.previous = 0;
  }
}
