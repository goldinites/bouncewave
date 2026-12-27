/** Keep the trace bounded even if the dock stays folded for a whole session. */
const MAX_FRAMES = 18000;

interface Frame {
  time: number;
  scene: string;
  menu: boolean;
  portrait: boolean;
  ratio: number;
}

export interface Segment extends Frame {
  events: string[];
  transitionMs?: number;
  intervals: number[];
}

/** A callback interval belongs to the frame submitted at its start. */
export class FrameLog {
  readonly segments: Segment[] = [];
  private readonly seen = new Set<string>();
  private previous?: number;
  private count = 0;

  get full() {
    return this.count >= MAX_FRAMES;
  }

  interrupt() {
    this.previous = undefined;
  }

  reset() {
    this.interrupt();
    this.count = 0;
    this.seen.clear();
    this.segments.length = 0;
  }

  record(frame: Frame) {
    if (this.full) return;
    const last = this.segments.at(-1);
    const delta = this.previous === undefined ? 0 : frame.time - this.previous;
    if (last && delta > 0) {
      if (last.events.length && last.transitionMs === undefined) last.transitionMs = delta;
      else last.intervals.push(delta);
    }

    if (!last || !delta || !sameConditions(last, frame)) {
      this.begin(frame, last, delta === 0);
    }
    this.previous = frame.time;
    this.count++;
  }

  private begin(frame: Frame, last: Segment | undefined, interrupted: boolean) {
    const events: string[] = [];
    if (last?.scene !== frame.scene) events.push(this.seen.has(frame.scene) ? 'return' : 'first');
    if (last) {
      if (last.portrait !== frame.portrait) events.push('turn');
      if (last.ratio !== frame.ratio) events.push('scale');
      if (last.menu !== frame.menu) events.push('mode');
      if (interrupted) events.push('resume');
    }
    this.seen.add(frame.scene);
    this.segments.push({ ...frame, events, intervals: [] });
  }
}

function sameConditions(a: Frame, b: Frame) {
  return (
    a.scene === b.scene && a.portrait === b.portrait && a.menu === b.menu && a.ratio === b.ratio
  );
}
