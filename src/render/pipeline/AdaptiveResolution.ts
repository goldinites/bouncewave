// Frame times are averaged over windows of this length before any decision
const WINDOW_MS = 1000;
// Measuring starts after this much play, so page load and font loading don't count
const WARMUP_MS = 2000;
// Frames longer than this are a hitch or a hidden tab, not steady load: ignored
const MAX_FRAME_MS = 250;

// Average frame time above SLOW (under ~50 fps) lowers quality a step; below FAST
// (a steady 60 fps or better) for UPGRADE_AFTER_MS raises it back
const SLOW_FRAME_MS = 20;
const FAST_FRAME_MS = 17.5;
const LONG_FRAME_MS = 25;
const LONG_FRAMES_PER_WINDOW = 8;
const UPGRADE_AFTER_MS = 8000;

// Each step fades a stable subset of background details over this many milliseconds.
const DETAIL_FADE_MS = 400;
const LOW_DETAIL = 2;

// Each step renders this share of the previous pixel ratio
const STEP = 0.8;
// This reduction in mean frame time is sufficient even if stalls remain frequent.
const MIN_IMPROVEMENT = 0.05;
// How long to stop adapting after a step down did not help
const LOCK_MS = 30000;

interface FrameSample {
  averageMs: number;
  frequent: boolean;
}

function improved(before: FrameSample, after: FrameSample): boolean {
  // Smoother delivery can be worthwhile even when the average barely changes.
  return (
    after.averageMs <= before.averageMs * (1 - MIN_IMPROVEMENT) ||
    (before.frequent && !after.frequent && after.averageMs <= before.averageMs)
  );
}

/**
 * Tries less background detail before lowering the canvas pixel ratio.
 *
 * Fill rate is what integrated GPUs and phones run out of first, so while frames are slow the
 * canvas is drawn at a lower pixel ratio and stretched by CSS. Steps back up once frames have
 * been fast for a while; a ratio that turned out too slow right after stepping up is not tried
 * again. If a step down doesn't speed frames up — the game is not fill-rate bound, or the
 * browser itself caps the frame rate (iOS Low Power Mode runs at 30 fps) — it is undone, so the
 * picture never gets blurry for nothing.
 */
export class AdaptiveResolution {
  private readonly levels: number[];
  /** Index into `levels`: 0 = sharpest. */
  private level = 0;
  /** Sharpest level allowed: raised past every level that proved too slow. */
  private ceiling = 0;

  private scene?: string;
  private detail = 0;
  private target = 0;
  private detailCeiling = 0;
  private detailTrial: { from: number; sample: FrameSample } | null = null;
  private restoredDetail = false;
  private skipDetail = false;

  /** Continuous reduction from zero (full detail) through one to two. */
  public get detailReduction(): number {
    return this.detail;
  }

  private elapsed = 0;
  private windowTime = 0;
  private windowFrames = 0;
  private longFrames = 0;
  private previousFrequent = false;
  private fastTime = 0;
  private lockedFor = 0;

  /** Set by a step down until the next window shows whether it helped. */
  private pendingCheck: { fromLevel: number; sample: FrameSample } | null = null;
  /** The level just stepped up to, until its first window has been judged. */
  private upgradedTo: number | null = null;

  /**
   * @param maxRatio the sharpest pixel ratio (the display's, capped)
   * @param minRatio never draws below this
   */
  constructor(maxRatio: number, minRatio = 0.75) {
    this.levels = [maxRatio];
    for (let ratio = maxRatio * STEP; ratio > minRatio; ratio *= STEP) {
      this.levels.push(ratio);
    }
    if (maxRatio > minRatio) this.levels.push(minRatio);
  }

  public get pixelRatio(): number {
    return this.levels[this.level];
  }

  /** Whether it draws at the sharpest ratio: frames have not run slow (or have recovered). */
  public get isAtBest(): boolean {
    return this.level === 0;
  }

  /**
   * @param frameMs wall-clock time since the previous frame
   * @param adaptiveScene identifies the visible scene if it supports reduced detail.
   * @returns true when the pixel ratio changed and the canvas has to be resized
   */
  public tick(frameMs: number, adaptiveScene?: string): boolean {
    if (this.scene !== adaptiveScene) {
      // A new scene has different costs. Never compare its first frame with the previous one.
      this.scene = adaptiveScene;
      this.detail = this.target = this.detailCeiling = 0;
      this.detailTrial = null;
      this.pendingCheck = null;
      this.upgradedTo = null;
      this.skipDetail = this.restoredDetail = false;
      this.windowTime = this.windowFrames = this.longFrames = this.fastTime = 0;
      this.previousFrequent = false;
    }
    if (!(frameMs > 0) || frameMs > MAX_FRAME_MS) return false;
    if (this.detail !== this.target) {
      // Measure only settled frames, so the cost of the old effects cannot spoil the trial.
      const step = frameMs / DETAIL_FADE_MS;
      this.detail =
        this.target > this.detail
          ? Math.min(this.target, this.detail + step)
          : Math.max(this.target, this.detail - step);
      return false;
    }

    this.elapsed += frameMs;
    if (this.elapsed < WARMUP_MS) return false;

    if (this.lockedFor > 0) {
      this.lockedFor -= frameMs;
      return false;
    }

    this.windowTime += frameMs;
    this.windowFrames++;
    if (frameMs > LONG_FRAME_MS) this.longFrames++;
    if (this.windowTime < WINDOW_MS) return false;

    const windowTime = this.windowTime;
    const sample = {
      averageMs: windowTime / this.windowFrames,
      frequent: this.longFrames >= LONG_FRAMES_PER_WINDOW,
    };
    this.windowTime = this.windowFrames = this.longFrames = 0;
    return this.evaluate(sample, windowTime);
  }

  private evaluate(sample: FrameSample, windowTime: number): boolean {
    const { averageMs, frequent } = sample;
    const slow = averageMs > SLOW_FRAME_MS || (frequent && this.previousFrequent);
    // Each quality level needs its own evidence of repeated stalls.
    this.previousFrequent = false;
    const check = this.pendingCheck;
    this.pendingCheck = null;
    if (check && !improved(check.sample, sample)) {
      this.level = check.fromLevel;
      this.upgradedTo = null;
      this.fastTime = 0;
      this.lockedFor = LOCK_MS;
      return true;
    }

    const trial = this.detailTrial;
    this.detailTrial = null;
    if (trial && !improved(trial.sample, sample)) {
      // Two individually small savings can be worthwhile together.
      if (slow && this.target < LOW_DETAIL) {
        this.target++;
        this.detailTrial = trial;
      } else {
        this.target = trial.from;
        this.skipDetail = true;
        if (this.level === this.levels.length - 1) this.lockedFor = LOCK_MS;
      }
      return false;
    }

    // Keep a recent upgrade under observation until the second window settles it.
    if (frequent && !slow) {
      this.previousFrequent = true;
      this.fastTime = 0;
      return false;
    }

    const upgradedTo = this.upgradedTo;
    this.upgradedTo = null;
    const restored = this.restoredDetail;
    this.restoredDetail = false;
    if (slow) {
      this.fastTime = 0;
      if (upgradedTo === this.level) this.ceiling = this.level + 1;
      if (restored) {
        this.target++;
        this.detailCeiling = this.target;
        return false;
      }
      if (this.scene && !this.skipDetail && this.target < LOW_DETAIL) {
        this.detailTrial = { from: this.target, sample };
        this.target++;
        return false;
      }
      if (this.level >= this.levels.length - 1) return false;

      this.pendingCheck = { fromLevel: this.level, sample };
      this.level++;
      return true;
    }

    if (
      averageMs < FAST_FRAME_MS &&
      (this.level > this.ceiling || this.target > this.detailCeiling || this.skipDetail)
    ) {
      this.fastTime += windowTime;
      if (this.fastTime < UPGRADE_AFTER_MS) return false;

      this.fastTime = 0;
      // Restore court sharpness first. A failed detail trial can be retried after recovery.
      if (this.level <= this.ceiling) {
        this.skipDetail = false;
        if (this.target > this.detailCeiling) {
          this.target--;
          this.restoredDetail = true;
        }
        return false;
      }
      this.level--;
      this.upgradedTo = this.level;
      return true;
    }

    this.fastTime = 0;
    return false;
  }
}
