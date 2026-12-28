import { readFileSync } from 'node:fs';
import { Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game } from '@/app/Game';
import { I18nManager } from '@/i18n/I18nManager';
import { Renderer } from '@/render/Renderer';
import { MatchEvent, MatchFlow } from '@/match/MatchFlow';
import { getDefaultProfile } from '@/profile/Profile';
import { PROFILE_KEY } from '@/profile/ProfileStore';
import { EventBus } from '@/shared/EventBus';
import { isPickableScene, SceneId } from '@/shared/scenes';
import { fakeContext } from '../helpers/fakeContext';

// The real page, so the game finds every element it expects
const BODY = /<body>([\s\S]*)<\/body>/
  .exec(readFileSync('index.html', 'utf8'))![1]
  .replace(/<script[\s\S]*?<\/script>/g, '');

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('#gameScreen button')];
const labels = () => buttons().map((button) => button.textContent);
const isMenuOpen = () => !$('#gameUI').classList.contains('game__ui--hidden');
const isPauseButtonShown = () => !$('#pauseButton').classList.contains('game-pause--hidden');
const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
const screenButton = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('#gameScreen button')].find(
    (button) => (button.getAttribute('aria-label') ?? button.textContent) === label,
  )!;
/** The value a quick match choice shows, by its name. */
const choice = (name: string) =>
  document
    .querySelector(`[role="spinbutton"][aria-label="${name}"]`)
    ?.getAttribute('aria-valuetext');
// The classic look's switch on the main menu
const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'KeyB',
  'KeyA',
];
/** PLAY, QUICK MATCH, then START as it is set up. */
const play = () => {
  buttons()[0].click();
  screenButton('QUICK MATCH').click();
  screenButton('START').click();
};

describe('Game', () => {
  let game: Game;

  /** A game as it opens, on a fresh page. */
  const open = () => {
    const opened = new Game($<HTMLCanvasElement>('#gameCanvas'));
    opened.init();
    return opened;
  };

  beforeEach(() => {
    localStorage.clear();
    // Someone who has already turned the tutorial down: PLAY goes straight to the modes
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ ...getDefaultProfile(), tutorial: 'skipped' }),
    );
    document.body.innerHTML = BODY;

    // A canvas context that also hands out gradients, which the renderer builds up front
    const { ctx, spies } = fakeContext();
    (spies.createLinearGradient as Mock).mockReturnValue(spies);
    (spies.createRadialGradient as Mock).mockReturnValue(spies);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as RenderingContext,
    );

    game = open();
  });

  afterEach(() => {
    game.dispose();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('opens on the main menu, with the title the page shows', () => {
    expect(isMenuOpen()).toBe(true);
    expect($('#gameTitle').textContent).toBe('BOUNCEWAVE');
    expect(labels()).toEqual(['PLAY', '2 PLAYERS', 'STATISTICS', 'SETTINGS']);
    expect(isPauseButtonShown()).toBe(false);
  });

  it('opens the modes from PLAY, and steps back through them on Esc', () => {
    buttons()[0].click();
    expect($('#gameTitle').textContent).toBe('GAME MODE');
    screenButton('QUICK MATCH').click();
    expect($('#gameTitle').textContent).toBe('QUICK MATCH');
    expect(isMenuOpen()).toBe(true);

    press('Escape');
    expect($('#gameTitle').textContent).toBe('GAME MODE');
    press('Escape');
    expect($('#gameTitle').textContent).toBe('BOUNCEWAVE');
    expect(labels()).toEqual(['PLAY', '2 PLAYERS', 'STATISTICS', 'SETTINGS']);
  });

  it('starts a match from PLAY, and pauses and resumes it with Esc', () => {
    play();
    expect(isMenuOpen()).toBe(false);
    expect(isPauseButtonShown()).toBe(true);

    press('Escape');
    expect(isMenuOpen()).toBe(true);
    expect($('#gameTitle').textContent).toBe('PAUSED');

    press('Escape');
    expect(isMenuOpen()).toBe(false);
  });

  it('shows two players’ match in landscape until the main menu, a quick match never', () => {
    const isLandscape = () => $('#gameContainer').classList.contains('game--landscape');
    buttons()[1].click(); // multiplayer
    expect($('#gameTitle').textContent).toBe('2 PLAYERS');
    expect(isLandscape()).toBe(false);

    screenButton('START').click();
    expect(isLandscape()).toBe(true);
    press('Escape'); // the pause stays in landscape with it
    expect(isLandscape()).toBe(true);
    buttons()[3].click(); // main menu
    expect(isLandscape()).toBe(false);

    play();
    expect(isLandscape()).toBe(false);
  });

  it('steps back from the settings to the pause menu on Esc', () => {
    play();
    press('Escape'); // pause
    buttons()[2].click(); // settings
    expect($('#gameTitle').textContent).toBe('SETTINGS');

    press('Escape');
    expect($('#gameTitle').textContent).toBe('PAUSED');
    expect(isMenuOpen()).toBe(true);
  });

  it('keeps the match length but takes the new opening backdrop on the next visit', () => {
    buttons()[0].click();
    screenButton('QUICK MATCH').click();
    const nextArrows = () => document.querySelectorAll<HTMLButtonElement>('[aria-label="Next"]');
    nextArrows()[2].click(); // points
    nextArrows()[0].click(); // background
    expect(choice('POINTS')).toBe('7');
    game.dispose();

    document.body.innerHTML = BODY;
    game = new Game($<HTMLCanvasElement>('#gameCanvas'));
    game.init();
    const { renderer } = game as unknown as { renderer: Renderer };
    const scene = renderer.scene;
    buttons()[0].click();
    screenButton('QUICK MATCH').click();
    expect(choice('POINTS')).toBe('7');
    if (!isPickableScene(scene)) throw new Error('Expected a match backdrop');
    expect(choice('BACKGROUND')).toBe(new I18nManager('en').getBackgroundName(scene));
  });

  it.each(['QUICK MATCH', '2 PLAYERS'])(
    'keeps the menu backdrop through %s setup and start',
    (mode) => {
      const { renderer } = game as unknown as { renderer: Renderer };
      if (mode === 'QUICK MATCH') buttons()[0].click();
      const scene = renderer.scene;
      if (!isPickableScene(scene)) throw new Error('Expected a match backdrop');
      screenButton(mode).click();
      expect(choice('BACKGROUND')).toBe(new I18nManager('en').getBackgroundName(scene));
      expect(renderer.isSurfing).toBe(false);
      screenButton('START').click();
      expect(renderer.scene).toBe(scene);
      expect(renderer.isSurfing).toBe(false);
    },
  );

  it('leaves the story off the PLAY menu of a build without it', () => {
    buttons()[0].click(); // play
    expect(labels()).toEqual(['QUICK MATCH', 'CHALLENGE', 'TUTORIAL', 'BACK']);
  });

  it('switches to the classic look from the main menu without Overdrive or skills', () => {
    const flow = (game as unknown as { flow: MatchFlow }).flow;
    play();
    expect(flow.overdriveCharges[0]).toBe(0);
    game.toMenu();

    // The classic main menu goes straight to the quick match's setup
    for (const code of KONAMI) press(code);
    screenButton('QUICK MATCH').click();
    screenButton('START').click();
    expect(flow.overdriveCharges).toEqual([null, null]);
  });

  it('restarts the match from the pause', () => {
    play();
    press('Escape'); // pause
    expect(labels()).toEqual(['RESUME', 'RESTART', 'SETTINGS', 'MAIN MENU']);

    // The same match again, on the backdrop it was being played on: no channels flick over
    const { renderer } = game as unknown as { renderer: { scene: string; switchChannel(): void } };
    const scene = renderer.scene;
    const switchChannel = vi.spyOn(renderer, 'switchChannel');
    buttons()[1].click(); // restart
    expect(switchChannel).not.toHaveBeenCalled();
    expect(renderer.scene).toBe(scene);
    expect(isMenuOpen()).toBe(false);
    expect(isPauseButtonShown()).toBe(true);
    press('Escape');
    expect($('#gameTitle').textContent).toBe('PAUSED');
  });

  it("shows a challenge's own backdrop on its card only, the player's everywhere else", () => {
    const { renderer, matchEvents } = game as unknown as {
      renderer: { scene: string; isShowingMystery: boolean };
      matchEvents: EventBus<MatchEvent>;
    };
    buttons()[0].click(); // play
    screenButton('CHALLENGE').click();
    expect(isPickableScene(renderer.scene as SceneId)).toBe(true);

    screenButton('FIRST SERVE').click();
    expect(renderer.scene).toBe('warehouse');
    press('Escape'); // back to the list
    expect(isPickableScene(renderer.scene as SceneId)).toBe(true);

    // After an attempt, the way back to the menus leaves the challenge's backdrop behind
    screenButton('FIRST SERVE').click();
    screenButton('START').click();
    expect(renderer.scene).toBe('warehouse');
    matchEvents.emit({ type: 'gameOver', winnerIndex: 1, scores: [0, 3] });
    expect(renderer.scene).toBe('warehouse'); // the attempt's result belongs to it
    screenButton('ALL CHALLENGES').click();
    expect(isPickableScene(renderer.scene as SceneId)).toBe(true);
  });

  it('plays the menus’ own music in every menu outside a match, the backdrop’s with its match', () => {
    const { music } = (
      game as unknown as { audio: { music: { enterPlace(place: unknown): void } } }
    ).audio;
    const places = vi.spyOn(music, 'enterPlace');
    const heard = () => new Set(places.mock.calls.map(([place]) => place));
    buttons()[0].click(); // play
    screenButton('QUICK MATCH').click();
    press('Escape');
    screenButton('CHALLENGE').click();
    screenButton('FIRST SERVE').click(); // the card shows its challenge's backdrop, silently
    press('Escape');
    press('Escape');
    expect(heard()).toEqual(new Set(['menu']));
    screenButton('QUICK MATCH').click();
    screenButton('START').click();
    expect(places.mock.calls.at(-1)?.[0]).toBeNull();
    // The pause belongs to the match: its music plays on
    places.mockClear();
    press('Escape');
    expect(places).not.toHaveBeenCalled();
  });

  it('changes the backdrops behind the menus, but not where one is picked or shown', () => {
    const { menuBackdrops } = game as unknown as {
      menuBackdrops: { setActive(isActive: boolean): void };
    };
    const changing = vi.spyOn(menuBackdrops, 'setActive');
    const isChanging = () => changing.mock.calls.at(-1)?.[0];
    buttons()[0].click(); // play
    expect(isChanging()).toBe(true);
    screenButton('QUICK MATCH').click();
    expect(isChanging()).toBe(false);
    press('Escape');
    expect(isChanging()).toBe(true);
    screenButton('CHALLENGE').click();
    screenButton('FIRST SERVE').click();
    expect(isChanging()).toBe(false);
  });

  it('tunes to each backdrop flicked to in the setup, with the old set’s relay', () => {
    const { sfx } = (game as unknown as { audio: { sfx: { playChannelTune(): void } } }).audio;
    const tunes = vi.spyOn(sfx, 'playChannelTune');
    buttons()[0].click(); // play
    screenButton('QUICK MATCH').click();
    const before = tunes.mock.calls.length;
    document.querySelectorAll<HTMLButtonElement>('[aria-label="Next"]')[0].click(); // background
    expect(tunes.mock.calls.length).toBe(before + 1);
  });

  it('cuts a random backdrop straight in on leaving the setup, no channels flicking past', () => {
    const { renderer } = game as unknown as {
      renderer: { isShowingMystery: boolean; background: { surf: unknown } };
    };
    buttons()[0].click(); // play
    screenButton('QUICK MATCH').click();
    for (let i = 0; i < 3 && !renderer.isShowingMystery; i++) screenButton('Next').click();
    expect(renderer.isShowingMystery).toBe(true);
    press('Escape');
    expect(renderer.isShowingMystery).toBe(false);
    expect(renderer.background.surf).toBeNull();
  });

  it('plays a challenge from its card and keeps it passed', () => {
    buttons()[0].click(); // play
    screenButton('CHALLENGE').click();
    screenButton('FIRST SERVE').click();
    screenButton('START').click();
    expect(isMenuOpen()).toBe(false);

    // The match ends in the player's win: the attempt's result comes instead of the game-over menu
    const { matchEvents } = game as unknown as { matchEvents: EventBus<MatchEvent> };
    matchEvents.emit({ type: 'gameOver', winnerIndex: 0, scores: [3, 0] });
    expect($('#gameTitle').textContent).toBe('PASSED!');
    expect(JSON.parse(localStorage.getItem('bouncewave_profile')!).challenges).toEqual({
      passed: ['warmUp'],
    });

    screenButton('ALL CHALLENGES').click();
    expect($('#gameSubtitle').textContent).toBe('PASSED: 1 / 18');
    expect(screenButton('FIRST SERVE').classList).toContain('challenge-list__item--passed');

    // A quick match after it is a quick match again: its end is the game-over menu
    press('Escape');
    screenButton('QUICK MATCH').click();
    screenButton('START').click();
    matchEvents.emit({ type: 'gameOver', winnerIndex: 1, scores: [1, 5] });
    expect($('#gameTitle').textContent).toBe('GAME OVER');
  });

  describe('the tutorial', () => {
    /** The game as someone new opens it: nothing saved. */
    const openNew = () => {
      game.dispose();
      localStorage.clear();
      game = open();
    };
    const tutorialState = () => JSON.parse(localStorage.getItem(PROFILE_KEY) ?? '{}').tutorial;
    const frame = (timestamp: number) =>
      (game as unknown as { runFrame(timestamp: number): void }).runFrame(timestamp);

    it('is offered on PLAY until turned down, and once turned down never again', () => {
      openNew();
      buttons()[0].click(); // play
      expect($('#gameTitle').textContent).toBe('FIRST TIME?');
      expect(labels()).toEqual(['YES', 'NO']);
      // Stepping back decides nothing: it is offered again
      press('Escape');
      buttons()[0].click();
      expect($('#gameTitle').textContent).toBe('FIRST TIME?');

      screenButton('NO').click();
      expect($('#gameTitle').textContent).toBe('GAME MODE');
      expect(tutorialState()).toBe('skipped');
      press('Escape');
      buttons()[0].click();
      expect($('#gameTitle').textContent).toBe('GAME MODE');
      // It stays on the PLAY menu
      expect(labels()).toContain('TUTORIAL');
    });

    it('plays on court, step by step, and its end leads on to a match', () => {
      openNew();
      const { music } = (
        game as unknown as { audio: { music: { enterPlace(place: unknown): void } } }
      ).audio;
      const places = vi.spyOn(music, 'enterPlace');
      buttons()[0].click(); // play
      screenButton('YES').click();
      // The tutorial has music of its own
      expect(places.mock.calls.at(-1)?.[0]).toBe('tutorial');
      // Nothing it hasn't taught yet: no perfect hits, no Overdrive meter
      const { flow, paddles } = game as unknown as {
        flow: MatchFlow;
        paddles: { hasPerfectZone: boolean }[];
      };
      expect(flow.overdriveCharges[0]).toBeNull();
      expect(paddles[0].hasPerfectZone).toBe(false);
      expect(isMenuOpen()).toBe(false);
      expect(isPauseButtonShown()).toBe(true);
      // Started is not gone through: left halfway, it is offered again
      expect(tutorialState() ?? null).toBeNull();

      // It starts with moving, told by the line over the court
      frame(1000);
      frame(1016);
      expect($('#gameCondition').textContent).toBe('MOVE: W/S, ↑/↓ OR THE MOUSE');

      // A move that needs explaining opens on a card, the match paused behind it
      const { tutorialCoach } = game as unknown as {
        tutorialCoach: { reset(step: string): void; stepIndex: number };
      };
      tutorialCoach.reset('perfect');
      frame(1024);
      expect(isMenuOpen()).toBe(true);
      expect($('#gameTitle').textContent).toBe('PERFECT HIT');
      expect($('.tutorial-card__demo')).not.toBeNull();
      expect(isPauseButtonShown()).toBe(false);
      screenButton('GOT IT').click();
      expect(isMenuOpen()).toBe(false);
      expect(isPauseButtonShown()).toBe(true);

      // Every step done: its end comes up, and it is kept as gone through
      tutorialCoach.stepIndex = 5;
      frame(1032);
      expect($('#gameTitle').textContent).toBe('WELL PLAYED!');
      expect(labels()).toEqual(['QUICK MATCH', 'MAIN MENU']);
      expect(tutorialState()).toBe('done');
      expect(isPauseButtonShown()).toBe(false);
      screenButton('QUICK MATCH').click();
      expect($('#gameTitle').textContent).toBe('QUICK MATCH');
    });

    it("counts for nothing in the player's record", () => {
      buttons()[0].click(); // play
      screenButton('TUTORIAL').click();
      const { matchEvents } = game as unknown as { matchEvents: EventBus<MatchEvent> };
      matchEvents.emit({ type: 'gameOver', winnerIndex: 0, scores: [1, 0] });
      expect(JSON.parse(localStorage.getItem(PROFILE_KEY)!).stats.played).toBe(0);
    });
  });

  it('switches every text outside the menus to the language picked', () => {
    buttons()[3].click(); // settings
    const language = [...document.querySelectorAll('#gameScreen .option-row')].at(-1)!;
    language.querySelector<HTMLButtonElement>('[aria-label="Next"]')!.click();

    expect(document.documentElement.lang).toBe('ru');
    expect($('#pauseButton').getAttribute('aria-label')).toBe('Пауза');
  });

  it('turns the music off on M, and back on at the volume it had', () => {
    const saved = () => JSON.parse(localStorage.getItem(PROFILE_KEY)!).settings.musicVolume;
    buttons()[3].click(); // settings
    const music = $<HTMLInputElement>('#gameScreen input[type=range]');
    music.value = '90';
    music.dispatchEvent(new Event('input', { bubbles: true }));
    expect(saved()).toBe(90);

    press('KeyM');
    expect(saved()).toBe(0);
    press('KeyM');
    expect(saved()).toBe(90);
  });

  it('stops answering the keyboard once disposed', () => {
    play();
    game.dispose();

    press('Escape');
    expect(isMenuOpen()).toBe(false);
  });
});
