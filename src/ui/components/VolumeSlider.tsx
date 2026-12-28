import { VOLUME, VOLUMES, Volume, stepVolume } from '@/shared/volume';
import { ButtonColor } from '@/ui/UIManager';

export interface VolumeSliderProps {
  name: string;
  color: ButtonColor;
  volume: Volume;
  text: string;
  onChange: (value: Volume) => void;
}

/** Keep the native range for assistive input. The painted scale follows the same steps. */
export function VolumeSlider({ name, color, volume, text, onChange }: VolumeSliderProps) {
  const step = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const down = e.code === 'ArrowLeft' || e.code === 'KeyA';
    if (!down && e.code !== 'ArrowRight' && e.code !== 'KeyD') return;
    e.preventDefault();
    onChange(stepVolume(volume, down ? -1 : 1));
  };
  return (
    <div class={`option-row game-button--${color}`}>
      <div class="volume">
        <div class="volume__label" aria-hidden="true">
          <span>{name}</span>
          <strong>{text}</strong>
        </div>
        <div class="volume__track" aria-hidden="true">
          {VOLUMES.slice(1).map((level) => (
            <span key={level} class={level <= volume ? 'filled' : ''} />
          ))}
          <i style={{ left: `${(volume / VOLUME.MAX) * 100}%` }} />
        </div>
        <input
          type="range"
          min={0}
          max={VOLUME.MAX}
          step={VOLUME.STEP}
          value={volume}
          class="volume__input"
          data-menu-item
          aria-label={name}
          aria-valuetext={text}
          onInput={(e) => onChange(e.currentTarget.valueAsNumber)}
          onKeyDown={step}
        />
      </div>
    </div>
  );
}
