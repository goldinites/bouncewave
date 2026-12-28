import { I18nManager } from '@/i18n/I18nManager';
import { LANGUAGES, TRANSLATIONS } from '@/i18n/translations';
import { DIFFICULTY_LEVELS } from '@/match/ai/difficulty';
import { MATCH_POINTS } from '@/match/modes/modes';
import { UserSettings } from '@/settings/UserSettings';
import { Look } from '@/shared/look';
import { BACKGROUND_CHOICES } from '@/shared/scenes';
import { MenuContext } from '@/ui/menus/MenuContext';
import { Choice } from '@/ui/components/OptionRow';
import { ButtonColor } from '@/ui/UIManager';

/** A setting picked from a list: its name and value between arrows that step it either way. */
export interface ChoiceEntry {
  kind: 'choice';
  key: keyof UserSettings;
  name: (i18n: I18nManager) => string;
  value: (settings: UserSettings, i18n: I18nManager) => string;
  /** Every value it can show, so its row keeps the widest one's room. */
  values: (i18n: I18nManager) => string[];
  color: ButtonColor;
}

interface VolumeEntry {
  kind: 'volume';
  key: 'musicVolume' | 'soundVolume';
  name: (i18n: I18nManager) => string;
  color: ButtonColor;
}

/** The settings menu, top to bottom. */
export const SETTINGS_MENU: (ChoiceEntry | VolumeEntry)[] = [
  {
    kind: 'volume',
    key: 'musicVolume',
    color: 'pink',
    name: (i18n) => i18n.t('music'),
  },
  {
    kind: 'volume',
    key: 'soundVolume',
    color: 'purple',
    name: (i18n) => i18n.t('sound'),
  },
  {
    kind: 'choice',
    key: 'language',
    color: 'green',
    name: (i18n) => i18n.t('lang'),
    value: (_, i18n) => i18n.t('lang_name'),
    // Each language is named in itself, whichever the menus are in
    values: () => LANGUAGES.map((language) => TRANSLATIONS[language].lang_name),
  },
];

/**
 * The menu supplies the opening backdrop. Difficulty and length carry over between visits.
 */
export const QUICK_MATCH_SETUP: ChoiceEntry[] = [
  {
    kind: 'choice',
    key: 'matchBackground',
    color: 'green',
    name: (i18n) => i18n.t('background'),
    value: (s, i18n) => i18n.getBackgroundName(s.matchBackground),
    values: (i18n) => BACKGROUND_CHOICES.map((choice) => i18n.getBackgroundName(choice)),
  },
  {
    kind: 'choice',
    key: 'difficulty',
    color: 'yellow',
    name: (i18n) => i18n.t('diff'),
    value: (s, i18n) => i18n.getDifficultyInfo(s.difficulty)[0],
    values: (i18n) => DIFFICULTY_LEVELS.map((level) => i18n.getDifficultyInfo(level)[0]),
  },
  {
    kind: 'choice',
    key: 'matchPoints',
    color: 'pink',
    name: (i18n) => i18n.t('points'),
    value: (s) => String(s.matchPoints),
    values: () => MATCH_POINTS.map(String),
  },
];

/**
 * The choices of a match of two players: the quick match's, but its difficulty, which sets how
 * well the CPU plays. They share the settings with it: the backdrop and length the players like.
 */
export const TWO_PLAYER_SETUP = (): ChoiceEntry[] =>
  QUICK_MATCH_SETUP.filter((entry) => entry.key !== 'difficulty');

/** A match's setup in a look: the classic one draws no backdrop, so it has none to choose. */
export const setupIn = (look: Look, entries: ChoiceEntry[]): ChoiceEntry[] =>
  look === 'classic' ? entries.filter((entry) => entry.key !== 'matchBackground') : entries;

/**
 * A choice as its row shows it, its arrows stepping the setting either way; the screen showing
 * it is drawn again by itself.
 */
export function choiceOf(
  { i18n, settings: store }: MenuContext,
  entry: ChoiceEntry,
  settings: UserSettings,
): Choice {
  return {
    id: entry.key,
    name: entry.name(i18n),
    value: entry.value(settings, i18n),
    values: entry.values(i18n),
    color: entry.color,
    onNext: () => store.cycle(entry.key, 1),
    onPrevious: () => store.cycle(entry.key, -1),
  };
}
