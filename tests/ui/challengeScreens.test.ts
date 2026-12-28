import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nManager } from '@/i18n/I18nManager';
import { ChallengeVerdict } from '@/match/modes/ChallengeJudge';
import { CHALLENGE_IDS, ChallengeId, CHALLENGES } from '@/match/modes/challenges';
import { MatchEvent } from '@/match/MatchFlow';
import {
  ChallengeProgress,
  challengeState,
  isEveryChallengePassed,
  markPassed,
  nextChallenge,
} from '@/profile/ChallengeProgress';
import { loadProfile } from '@/profile/migrations';
import { SettingsStore } from '@/settings/SettingsStore';
import { getDefaultSettings } from '@/settings/UserSettings';
import { EventBus } from '@/shared/EventBus';
import { describeFinale, describeShortfall } from '@/ui/text/challengeTexts';
import { MenuController } from '@/ui/MenuController';
import { UIManager } from '@/ui/UIManager';
import { fakeMenuSounds } from '../helpers/fakeMenuSounds';

const progressOf = (...passed: ChallengeId[]): ChallengeProgress => ({ passed });

/** The tier tab shown in the challenges' list, as it reads. */
const shownTier = () => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent;

describe('progress through the challenges', () => {
  it('has every challenge open from the start, in any order', () => {
    const states = (progress: ChallengeProgress) =>
      CHALLENGE_IDS.slice(0, 4).map((id) => challengeState(progress, id));

    expect(states(progressOf())).toEqual(['open', 'open', 'open', 'open']);
    expect(states(progressOf('twoBalls', 'bricks'))).toEqual(['open', 'passed', 'open', 'passed']);
  });

  it('keeps the passed ones once each, in the order of the list', () => {
    let progress = progressOf();
    progress = markPassed(progress, 'insanity');
    progress = markPassed(progress, 'warmUp');
    expect(markPassed(progress, 'insanity')).toBe(progress);
    expect(progress.passed).toEqual(['warmUp', 'insanity']);
    expect(isEveryChallengePassed(progress)).toBe(false);
    expect(isEveryChallengePassed(progressOf(...CHALLENGE_IDS))).toBe(true);
  });

  it('knows which comes next, and that none comes after the last', () => {
    expect(nextChallenge('warmUp')).toBe('twoBalls');
    expect(nextChallenge(CHALLENGE_IDS[CHALLENGE_IDS.length - 1])).toBeNull();
  });

  it('loads the passed ones it knows, and forgets the rest', () => {
    const load = (challenges: unknown) => loadProfile({ version: 3, challenges }).challenges;

    expect(load({ passed: ['blitz', 'moon', 'warmUp', 'blitz', 7] })).toEqual({
      passed: ['warmUp', 'blitz'],
    });
    expect(load({ passed: 'warmUp' })).toEqual({ passed: [] });
    expect(load('everything')).toEqual({ passed: [] });
  });
});

describe('the challenges in words', () => {
  const en = new I18nManager('en');
  const ru = new I18nManager('ru');

  it('fills a text in, numbers as the language writes them', () => {
    expect(en.format('shortRally', { n: 1500, target: 2 })).toBe('RALLY: 1,500 OF 2');
    expect(ru.format('shortRally', { n: 1500, target: 2 })).toBe('РОЗЫГРЫШ: 1 500 ИЗ 2');
    expect(en.format('shortRally', { n: 18 })).toBe('RALLY: 18 OF {target}');
  });

  it('says what a failed attempt fell short by', () => {
    const verdict = (challenge: ChallengeId, progress: number, target: number) =>
      ({ challenge, isPassed: false, progress, target }) satisfies ChallengeVerdict;

    expect(describeShortfall(en, verdict('longRally', 18, 20))).toBe('RALLY: 18 OF 20');
    expect(describeShortfall(ru, verdict('survival', 7, 15))).toBe('ОЧКИ: 7 ИЗ 15');
    // The goal reached, the attempt spoilt another way
    expect(describeShortfall(en, verdict('shutout', 3, 3))).toBe('A POINT WAS LOST');
    expect(describeShortfall(en, verdict('shutout', 1, 3))).toBe('POINTS: 1 OF 3');
  });

  it('ends each attempt on a sign that says what decided it, not just GAME OVER', () => {
    const en = new I18nManager('en');
    const sign = (
      challenge: ChallengeId,
      [progress, target]: [number, number],
      winnerIndex: 0 | 1,
      reason: 'points' | 'time' | 'rally',
      scores: [number, number],
      isPassed = false,
    ) =>
      describeFinale(
        en,
        { challenge, isPassed, progress, target },
        { winnerIndex, reason, scores },
      );

    // Long Rally's score means nothing: its sign counts the hits, the clock or the goal reached
    expect(sign('longRally', [18, 20], 1, 'time', [2, 3])).toEqual({
      label: 'TIME UP',
      text: '18 / 20',
    });
    expect(sign('longRally', [20, 20], 0, 'rally', [0, 1], true)).toEqual({
      label: 'YOU WIN',
      text: '20 / 20',
    });
    expect(sign('blitz', [2, 3], 1, 'time', [2, 1])).toEqual({ label: 'TIME UP', text: '2 : 1' });
    expect(sign('blitz', [1, 3], 1, 'points', [1, 3])).toEqual({
      label: 'GAME OVER',
      text: '1 : 3',
    });
    expect(sign('shutout', [2, 3], 1, 'points', [2, 1]).label).toBe('POINT LOST');
    expect(sign('survival', [7, 10], 1, 'points', [7, 3]).label).toBe('OUT OF LIVES');
    expect(sign('warmUp', [1, 3], 1, 'points', [1, 3]).label).toBe('GAME OVER');
  });
});

describe('the challenges in the menus', () => {
  const managers: UIManager[] = [];

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="gameUI"></div><h1 id="gameTitle"></h1><p id="gameSubtitle"></p>
      <div id="gameScreen"></div><button id="pauseButton"></button>`;
  });

  afterEach(() => {
    managers.splice(0).forEach((manager) => manager.dispose());
  });

  const setup = (passed: ChallengeId[] = [], isChallengeMatch = true) => {
    const i18n = new I18nManager('en');
    const ui = new UIManager(i18n);
    managers.push(ui);
    const actions = {
      onStartGame: vi.fn(),
      onStartQuickMatch: vi.fn(),
      onStartChallenge: vi.fn(),
      onResumeGame: vi.fn(),
      onReturnToMainMenu: vi.fn(),
      onUnlockAudio: vi.fn(),
      isChallengeMatch: () => isChallengeMatch,
    };
    const store = new SettingsStore({ load: getDefaultSettings, save: () => {} });
    const menu = new MenuController(ui, i18n, fakeMenuSounds(), store, actions, undefined, {
      get: () => ({ passed }),
    });
    const screenButtons = () => [
      ...document.querySelectorAll<HTMLButtonElement>('#gameScreen button'),
    ];
    const button = (label: string) => screenButtons().find((b) => b.textContent === label)!;
    const title = () => document.getElementById('gameTitle')?.textContent;
    const subtitle = () => document.getElementById('gameSubtitle')?.textContent;
    const text = (selector: string) => document.querySelector(selector)?.textContent;
    return { menu, actions, screenButtons, button, title, subtitle, text };
  };

  it('opens the list from PLAY a tier at a time: every challenge open, the passed ones ticked', () => {
    const { menu, screenButtons, button, title, subtitle } = setup(['warmUp', 'giant']);
    menu.showPlayMenu();
    button('CHALLENGE').click();

    expect(title()).toBe('CHALLENGE');
    expect(subtitle()).toBe('PASSED: 2 / 18');
    const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const items = () => screenButtons().filter((b) => b.matches('.challenge-list__item'));
    const names = () => items().map((b) => b.textContent);

    // Every tier a tab, with how many of its six are passed; the first one's shown
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'ROOKIE 1/6',
      'MASTER 0/6',
      'LEGEND 1/6',
    ]);
    expect(shownTier()).toBe('ROOKIE 1/6');
    expect(names()).toEqual([
      'FIRST SERVE',
      'SPLIT',
      'MARATHON',
      'BREAKOUT',
      'CROSSWIND',
      'OVERHEAT',
    ]);
    expect(items().every((b) => !b.disabled)).toBe(true);
    expect(items()[0].classList).toContain('challenge-list__item--passed');
    expect(items()[1].classList).toContain('challenge-list__item--open');
    tabs()[1].click();
    expect(shownTier()).toBe('MASTER 0/6');
    expect(names()).toEqual([
      'ATTRITION',
      'BLACKOUT',
      'COUNTDOWN',
      'PINBALL',
      'SLIDE',
      'DEAD ZONE',
    ]);
    tabs()[2].click();
    expect(names()).toEqual([
      'TAG TEAM',
      'GOLIATH',
      'PERFECT GAME',
      'SURVIVAL',
      'INSANITY',
      'CHAOS',
    ]);
    expect(items()[1].classList).toContain('challenge-list__item--passed');
    expect(screenButtons().at(-1)?.textContent).toBe('BACK');
  });

  it('opens on the tier of the first challenge still to pass, and keeps the last one opened', () => {
    const warehouse = CHALLENGE_IDS.filter((id) => CHALLENGES[id].scene === 'warehouse');
    const { menu, button, title } = setup(warehouse);
    menu.showPlayMenu();
    button('CHALLENGE').click();
    expect(shownTier()).toBe('MASTER 0/6');

    // Back to the list from a card of another tier: that tier's page
    menu.showChallengeCard('insanity');
    expect(menu.goBack()).toBe(true);
    expect(title()).toBe('CHALLENGE');
    expect(shownTier()).toBe('LEGEND 0/6');
  });

  it("shows a challenge's card, starts it, and steps back on Esc to the list and PLAY", () => {
    const { menu, actions, button, title, subtitle, text } = setup();
    menu.showChallengeList();
    button('CROSSWIND').click();

    expect(title()).toBe('CROSSWIND');
    expect(subtitle()).toBe(
      'Win to 5 against a Normal opponent in a gusting wind that turns now and then',
    );
    expect(text('.challenge-card__passed')).toBeUndefined();

    button('START').click();
    expect(actions.onStartChallenge).toHaveBeenCalledWith('wind');
    expect(actions.onUnlockAudio).toHaveBeenCalled();

    expect(menu.goBack()).toBe(true);
    expect(title()).toBe('CHALLENGE');
    expect(menu.goBack()).toBe(true);
    expect(title()).toBe('GAME MODE');
  });

  it('marks a passed challenge on its card', () => {
    const { menu, text } = setup(['insanity']);
    menu.showChallengeCard('insanity');

    expect(text('.challenge-card__passed')).toBe('PASSED!');
  });

  it('shows a passed attempt in place of the game-over menu, then NEXT', () => {
    const { menu, actions, screenButtons, button, title, subtitle, text } = setup(['warmUp']);
    const events = new EventBus<MatchEvent>();
    menu.listenTo(events);
    events.emit({ type: 'gameOver', winnerIndex: 0, scores: [3, 1] });
    expect(document.querySelectorAll('#gameScreen button')).toHaveLength(0);

    menu.showChallengeResult({
      verdict: { challenge: 'warmUp', isPassed: true, progress: 3, target: 3 },
      isAllPassed: false,
    });
    expect(title()).toBe('PASSED!');
    expect(subtitle()).toBe('FIRST SERVE');
    expect(text('.challenge-result__message')).toBe('');
    expect(screenButtons().map((b) => b.textContent)).toEqual(['NEXT', 'ALL CHALLENGES']);

    button('NEXT').click();
    expect(actions.onReturnToMainMenu).toHaveBeenCalledOnce();
    expect(title()).toBe('SPLIT');
  });

  it('shows a failed attempt: what it fell short by, TRY AGAIN and the list', () => {
    const { menu, actions, screenButtons, button, title, text } = setup();
    menu.showChallengeResult({
      verdict: { challenge: 'longRally', isPassed: false, progress: 18, target: 20 },
      isAllPassed: false,
    });

    expect(title()).toBe('NOT PASSED');
    expect(text('.challenge-result__message')).toBe('RALLY: 18 OF 20');
    expect(document.querySelector('.challenge-result__message--celebration')).toBeNull();
    expect(screenButtons().map((b) => b.textContent)).toEqual(['TRY AGAIN', 'ALL CHALLENGES']);

    button('TRY AGAIN').click();
    expect(actions.onStartGame).toHaveBeenCalledOnce();
    button('ALL CHALLENGES').click();
    expect(actions.onReturnToMainMenu).toHaveBeenCalledOnce();
    expect(title()).toBe('CHALLENGE');
  });

  it('celebrates every challenge passed, whichever was the last to go', () => {
    const { menu, screenButtons, text } = setup([...CHALLENGE_IDS]);
    menu.showChallengeResult({
      verdict: { challenge: 'blitz', isPassed: true, progress: 5, target: 5 },
      isAllPassed: true,
    });
    expect(text('.challenge-result__message--celebration')).toBe('EVERY CHALLENGE PASSED');
    expect(screenButtons().map((b) => b.textContent)).toEqual(['NEXT', 'ALL CHALLENGES']);

    // After the last in the list there is no NEXT
    menu.showChallengeResult({
      verdict: { challenge: 'chaos', isPassed: true, progress: 7, target: 7 },
      isAllPassed: false,
    });
    expect(screenButtons().map((b) => b.textContent)).toEqual(['ALL CHALLENGES']);
  });

  it('still shows the game-over menu after a quick match', () => {
    const { menu } = setup([], false);
    const events = new EventBus<MatchEvent>();
    menu.listenTo(events);
    events.emit({ type: 'gameOver', winnerIndex: 0, scores: [5, 1] });

    expect(document.getElementById('gameTitle')?.textContent).toBe('YOU WIN');
  });
});
