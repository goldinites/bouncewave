import { render } from 'preact';
import { gameFont } from '@/shared/fonts';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Cathedral, Preview, ResortLayer, Stats } from './preview';
import '@fontsource-variable/tektur/wght.css';
import './studio.css';

const resortLayers = {
  sky: ['Небо', 'Sky'],
  forest: ['Лес', 'Forest'],
  bank: ['Отель и вода', 'Hotel and pool'],
  fog: ['Туман у берега', 'Shore fog'],
  bathers: ['Макаки', 'Macaques'],
  steam: ['Пар', 'Steam'],
  front: ['Передний план', 'Foreground'],
  flakes: ['Снег', 'Snow'],
} satisfies Record<ResortLayer, string[]>;
const sketchLayers = {
  back: ['Архитектура', 'Architecture'],
  light: ['Свет и лучи', 'Light and beams'],
  stage: ['Диджей и сцена', 'DJ and stage'],
  front: ['Передний план', 'Foreground'],
  shade: ['Затемнение', 'Shading'],
};
const englishTitles = [
  'Organ Mass',
  'Holy Disco',
  'Electric Organ',
  'Midnight Mass',
  'Cathedral Rave',
];

function Studio({ cathedral }: { cathedral: Cathedral }) {
  const [lang, setLang] = useState(navigator.language.startsWith('ru') ? 0 : 1);
  const tr = (ru: string, en: string) => (lang ? en : ru);
  const [scene, setScene] = useState(0);
  const [portrait, setPortrait] = useState(false);
  const [court, setCourt] = useState(true);
  const [paused, setPaused] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [mode, setMode] = useState(1);
  const [masks, setMasks] = useState([new Set<string>(), new Set<string>()]);
  const hidden = masks[scene ? 1 : 0];
  const main = useRef<HTMLCanvasElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const preview = useRef<Preview | null>(null);
  const [stats, report] = useState<Stats>({ fps: 0, ms: 0, bytes: 0, particles: 0, times: {} });
  const [event, setEvent] = useState(0);

  useLayoutEffect(() => {
    document.documentElement.lang = lang ? 'en' : 'ru';
  }, [lang]);
  useLayoutEffect(() => {
    const player = new Preview(
      main.current!.getContext('2d')!,
      mini.current!.getContext('2d')!,
      cathedral,
      report,
    );
    preview.current = player;
    return () => player.dispose();
  }, [cathedral]);
  useLayoutEffect(() => {
    preview.current!.update({ scene, portrait, mode, court, paused, hidden });
  }, [scene, portrait, mode, court, paused, hidden, event]);

  function toggle(id: string) {
    const mask = new Set(hidden);
    if (mask.has(id)) mask.delete(id);
    else mask.add(id);
    setMasks(scene ? [masks[0], mask] : [mask, masks[1]]);
  }
  function react(win: boolean) {
    preview.current!.react(win);
    setEvent(event + 1);
  }
  return (
    <>
      <header>
        <h1>
          <i>BW</i> Scene Studio
        </h1>
        <select
          aria-label={tr('Сцена', 'Scene')}
          value={scene}
          onChange={(e) => setScene(+e.currentTarget.value)}
        >
          <option value="0">{tr('Обезьянья лига', 'Monkey League')}</option>
          <optgroup label={tr('Кафедральный рейв', 'Cathedral Rave')}>
            {cathedral.titles.map(([tag, title], i) => (
              <option value={i + 1} key={tag}>
                {tag} · {lang ? englishTitles[i] : title}
              </option>
            ))}
          </optgroup>
        </select>
        <div class="group">
          {[tr('Меню', 'Menu'), tr('Матч', 'Match'), tr('Пик', 'Peak')].map((name, i) => (
            <button key={i} aria-pressed={i === mode} onClick={() => setMode(i)}>
              {name}
            </button>
          ))}
        </div>
        <button class="pause" aria-pressed={paused} onClick={() => setPaused(!paused)}>
          {paused ? tr('▶ Запустить', '▶ Play') : tr('Ⅱ Пауза', 'Ⅱ Pause')}
        </button>
        <button onClick={() => setLang(1 - lang)}>{lang ? 'RU' : 'EN'}</button>
      </header>
      <main>
        <aside class="layers">
          <h2>{tr('Слои', 'Layers')}</h2>
          {Object.entries(scene ? sketchLayers : resortLayers).map(([id, name]) => (
            <label key={id}>
              <input type="checkbox" checked={!hidden.has(id)} onChange={() => toggle(id)} />
              <span>
                {name[lang]}
                {!scene && !hidden.has(id) && stats.times[id] !== undefined && (
                  <small class="timing">
                    {stats.times[id].toFixed(2)} {tr('мс', 'ms')}
                  </small>
                )}
              </span>
            </label>
          ))}
          {!scene && (
            <small data-particles>
              {tr('Снег и пар', 'Snow and steam')} · {stats.particles}
            </small>
          )}
        </aside>
        <section>
          <div class="screen">
            <canvas ref={main} aria-label={tr('Сцена', 'Scene')} />
          </div>
          <footer>
            <span>{paused ? 'Ⅱ' : stats.fps} FPS</span>
            <span>
              {tr('Кадр', 'Frame')}{' '}
              <b>
                {stats.ms.toFixed(2)} {tr('мс', 'ms')}
              </b>
            </span>
            <span>
              {tr('Кэш', 'Cache')}{' '}
              <b>
                {(stats.bytes / 1048576).toFixed(2)} {tr('МиБ', 'MiB')}
              </b>
            </span>
            <span>{portrait ? '500 × 800' : '800 × 500'}</span>
          </footer>
        </section>
        <aside class="tools">
          <h2>{tr('Вид', 'View')}</h2>
          <div class="group">
            <button aria-pressed={!portrait} onClick={() => setPortrait(false)}>
              {tr('Альбом', 'Wide')}
            </button>
            <button aria-pressed={portrait} onClick={() => setPortrait(true)}>
              {tr('Портрет', 'Portrait')}
            </button>
          </div>
          <label>
            <input type="checkbox" checked={court} onChange={() => setCourt(!court)} />
            {tr('Корт', 'Court')}
          </label>
          <h2>{tr('Реакции', 'Reactions')}</h2>
          <div class="group">
            <button disabled={!!scene} onClick={() => react(false)}>
              {tr('Гол', 'Goal')}
            </button>
            <button disabled={!!scene} onClick={() => react(true)}>
              {tr('Победа', 'Victory')}
            </button>
          </div>
          {!!scene && (
            <small>
              {tr(
                'Реакции доступны в «Обезьяньей лиге».',
                'Reactions are available in Monkey League.',
              )}
            </small>
          )}
          <h2>{tr('Миниатюра', 'Thumbnail')} · 25%</h2>
          <canvas ref={mini} aria-label={tr('Миниатюра', 'Thumbnail')} />
        </aside>
      </main>
    </>
  );
}

const root = document.querySelector('#studio')!;
// A paused first frame must already have the resort's final sign lettering.
await document.fonts.load(gameFont(800, 16));
const sketches = document.createElement('iframe');
sketches.hidden = true;
sketches.src = '../../docs/backgrounds/cathedral-rave-gallery.html?studio';
const listeners = new AbortController();
sketches.addEventListener(
  'load',
  () => {
    const adapter = (sketches.contentWindow as Window & { cathedral?: Cathedral }).cathedral;
    if (adapter) render(<Studio cathedral={adapter} />, root);
    else root.textContent = 'Не удалось загрузить эскизы / Sketches unavailable';
  },
  { once: true, signal: listeners.signal },
);
document.body.append(sketches);
window.addEventListener(
  'pagehide',
  (event) => {
    if (event.persisted) return;
    listeners.abort();
    render(null, root);
    sketches.remove();
  },
  { signal: listeners.signal },
);
