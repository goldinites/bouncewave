import { AudioSpectrum } from '@/scenes/AudioSpectrum';
import { SceneId } from '@/shared/scenes';

/** How the game feels right now; set by the renderer, read by every background. */
export interface BackgroundMood {
  /** Overall laser brightness, eased by the renderer (dim during play, full in menus). */
  laserIntensity: number;
  /** Rally climax in [0, 1]. */
  climax: number;
  /** Victory celebration in [0, 1]. */
  celebration: number;
}

/**
 * Where the ball the point turns on (the match's lead ball) is drawn, in court units; null when
 * a backdrop must not give it away (in the dark) or there is none.
 */
export type BackdropBall = Readonly<{ drawX: number; drawY: number }> | null;

/** What a background needs to draw one frame. */
export interface BackgroundFrame extends BackgroundMood {
  /** Pixels per game unit for stills, independent of the adaptive output resolution. */
  cacheScale?: number;
  /** Only a dedicated, unshifted background surface can be cached in full. */
  cacheBackdrop?: boolean;
  /** Zero at full detail, one at medium and two at low, including intermediate fades. */
  detailReduction?: number;
  ctx: CanvasRenderingContext2D;
  spectrum: AudioSpectrum;
  /** Beat strength in [0, 1]. */
  pulse: number;
  time: number;
  isRotated: boolean;
}

/**
 * One animated backdrop behind the court. To add one, implement this and list it in
 * BackgroundRenderer; the optional hooks are only needed by backgrounds with their own motion.
 */
export interface Background {
  /** Which backdrop this is, so the music can play its own song behind it. */
  readonly scene: SceneId;

  /** Share of dark tint drawn over this background so the court reads clearly on top. */
  readonly overlayTint: number;
  /** Keep contrast steady when the scene supplies its own local beat reactions. */
  readonly steadyTint?: boolean;
  /** Only opt in if reducing detail actually skips drawing work. */
  readonly adaptiveDetail?: boolean;

  render(frame: BackgroundFrame): void;

  /** Advances only the visible frame. A return accounts for time away separately. */
  advance?(dt: number, pulse: number, heat: number, ball: BackdropBall): void;

  /** Skip hidden seconds once, without replaying unseen beats or goals. */
  resume?(seconds: number): void;

  /** Prepare one part of a known upcoming scene before it comes on screen. */
  prepareNext?(ctx: CanvasRenderingContext2D, portrait: boolean, cacheScale?: number): void;

  /** Drop rebuildable pixel storage without losing the layout or animation state. */
  releaseCache?(): void;
  readonly cacheBytes?: number;

  /** Victory burst. */
  triggerDrop?(): void;

  /** A point scored: whatever in the backdrop answers a goal. */
  onGoal?(): void;
}
