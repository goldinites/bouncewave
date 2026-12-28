import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackgroundMenu } from '@/debug/menus/BackgroundMenu';
import { SCENES } from '@/shared/scenes';

describe('BackgroundMenu', () => {
  const menus: BackgroundMenu[] = [];
  const setup = () => {
    const onPick = vi.fn();
    const menu = new BackgroundMenu(onPick);
    menus.push(menu);
    const links = () => [...document.querySelectorAll<HTMLAnchorElement>('nav a')];
    return { menu, onPick, links };
  };

  afterEach(() => {
    menus.splice(0).forEach((menu) => menu.dispose());
    history.replaceState(null, '', '/');
  });

  it('links to every background, keeping the debug overlay on', () => {
    const { links } = setup();

    expect(links().map((link) => link.textContent)).toEqual([...SCENES]);
    const onsen = new URL(links()[SCENES.indexOf('onsen')].href);
    expect(onsen.searchParams.get('bg')).toBe('onsen');
    expect(onsen.searchParams.has('debug')).toBe(true);
  });

  it('switches on a plain click without leaving the page, and remembers it in the address', () => {
    const { onPick, links } = setup();

    links()[SCENES.indexOf('onsen')].click();
    expect(onPick).toHaveBeenCalledExactlyOnceWith('onsen');
    expect(new URLSearchParams(window.location.search).get('bg')).toBe('onsen');
  });

  it('lists the backgrounds it is given, the challenges’ own among them', () => {
    const menu = new BackgroundMenu(vi.fn(), ['lasers', 'warehouse']);
    menus.push(menu);
    const names = [...document.querySelectorAll<HTMLAnchorElement>('nav a')].map(
      (link) => link.textContent,
    );
    expect(names).toEqual(['lasers', 'warehouse']);
  });

  it('marks the background on screen', () => {
    const { menu, links } = setup();
    menu.setCurrent('neonCity');

    const current = links().filter((link) => link.getAttribute('aria-current') === 'true');
    expect(current.map((link) => link.textContent)).toEqual(['neonCity']);
  });

  it('shows and hides with the debug overlay', () => {
    const { menu } = setup();
    const nav = () => document.querySelector<HTMLElement>('nav')!;

    expect(nav().style.display).toBe('none');
    menu.setVisible(true);
    expect(nav().style.display).toBe('flex');
  });
});
