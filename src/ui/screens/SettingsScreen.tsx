import { ButtonColor } from '@/ui/UIManager';
import { MenuButton } from '@/ui/components/MenuButton';
import { Choice, OptionRow } from '@/ui/components/OptionRow';
import { VolumeSlider, VolumeSliderProps } from '@/ui/components/VolumeSlider';

/** A button that opens another screen from the settings (the controls). */
export interface Link {
  id: string;
  label: string;
  color: ButtonColor;
  onClick: () => void;
}

export type SettingsItem =
  | ({ kind: 'choice' } & Choice)
  | ({ kind: 'link' } & Link)
  | ({ kind: 'volume'; id: string } & VolumeSliderProps);

export interface SettingsScreenProps {
  items: readonly SettingsItem[];
  /** The arrows' names for screen readers. */
  previousLabel: string;
  nextLabel: string;
  backLabel: string;
  onBack: () => void;
}

/** Keep slider identities stable while the store redraws the settings during a drag. */
export function SettingsScreen({
  items,
  previousLabel,
  nextLabel,
  backLabel,
  onBack,
}: SettingsScreenProps) {
  return (
    <div class="screen-buttons screen-buttons--wide screen-buttons--settings">
      {items.map((item) =>
        item.kind === 'link' ? (
          <MenuButton key={item.id} color={item.color} onClick={item.onClick}>
            {item.label}
          </MenuButton>
        ) : item.kind === 'volume' ? (
          <VolumeSlider key={item.id} {...item} />
        ) : (
          <OptionRow
            key={item.id}
            choice={item}
            previousLabel={previousLabel}
            nextLabel={nextLabel}
          />
        ),
      )}
      <MenuButton onClick={onBack}>{backLabel}</MenuButton>
    </div>
  );
}
