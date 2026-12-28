import { version } from '../../../package.json';
import { FrameLog } from '@/debug/performance/FrameLog';

export function frameStats(intervals: readonly number[], hz: number) {
  const values = [...intervals].sort((a, b) => a - b);
  const percentile = (p: number) => values[Math.ceil(p * values.length) - 1] ?? 0;
  let missed = 0;
  for (const ms of values) missed += Math.max(0, Math.round((ms * hz) / 1000) - 1);
  return {
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    missedPercent: (100 * missed) / Math.max(1, values.length + missed),
  };
}

/** Summarize on demand so sorting samples never runs during the measured rally. */
export class FramePanel {
  readonly element = document.createElement('div');
  private readonly output = document.createElement('textarea');
  private readonly listeners = new AbortController();
  private readonly hz = document.createElement('select');
  private readonly battery = document.createElement('select');

  constructor(
    private readonly log: FrameLog,
    private readonly ru: boolean,
  ) {
    const tr = (ruText: string, en: string) => (ru ? ruText : en);
    this.element.className = 'dbg-frames';
    const signal = this.listeners.signal;
    const field = (select: HTMLSelectElement, title: string, options: string[]) => {
      const label = document.createElement('label');
      label.textContent = title;
      for (const text of options) {
        const option = document.createElement('option');
        option.textContent = text;
        select.append(option);
      }
      select.addEventListener('change', () => this.refresh(), { signal });
      label.append(select);
      this.element.append(label);
    };
    field(
      this.hz,
      tr('Экран', 'Display'),
      ['60', '90', '120', '144'].map((n) => n + ' Hz'),
    );
    field(this.battery, tr('Энергосбережение', 'Low power'), [
      tr('Не указано', 'Unknown'),
      tr('Вкл', 'On'),
      tr('Выкл', 'Off'),
    ]);
    const actions = document.createElement('div');
    const button = (text: string, run: () => void) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.addEventListener('click', run, { signal });
      actions.append(b);
      return b;
    };
    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    button(tr('Обновить', 'Refresh'), () => {
      status.textContent = '';
      this.refresh();
    });
    button(tr('Копировать', 'Copy'), async () => {
      this.refresh();
      try {
        await navigator.clipboard.writeText(this.output.value);
        status.textContent = tr('Скопировано', 'Copied');
      } catch {
        this.output.focus();
        this.output.select();
        status.textContent = tr('Скопируйте выделенный текст', 'Copy the selected text');
      }
    });
    button(tr('Сброс', 'Reset'), () => {
      this.log.reset();
      this.refresh();
      status.textContent = '';
    });
    this.output.readOnly = true;
    this.output.className = 'dbg-mono';
    this.output.rows = 10;
    this.output.setAttribute('aria-label', tr('Отчёт по кадрам', 'Frame report'));
    this.element.append(actions, status, this.output);
  }

  private refresh() {
    const hz = parseInt(this.hz.value, 10);
    const standalone = window.matchMedia('(display-mode: standalone)').matches;
    const lines = [
      'BounceWave ' + version + ' · ' + (standalone ? 'PWA' : 'Browser') + ' · ' + this.hz.value,
      (this.ru ? 'Энергосбережение ' : 'Low power ') + this.battery.value,
      this.ru ? 'Интервалы rAF, мс · потери ≈ %' : 'rAF intervals, ms · missed ≈ %',
    ];
    if (this.log.full)
      lines.push(
        this.ru ? 'Запись заполнена. Сбросьте для новой.' : 'Log full. Reset to record again.',
      );
    const labels: Record<string, string> = {
      first: 'первый',
      return: 'возврат',
      turn: 'поворот',
      scale: 'масштаб',
      mode: 'режим',
      resume: 'продолжение',
    };
    for (const segment of this.log.segments) {
      const { scene, menu, portrait, ratio, events, intervals, transitionMs } = segment;
      const mode = this.ru ? (menu ? 'меню' : 'матч') : menu ? 'menu' : 'match';
      const orientation = this.ru
        ? portrait
          ? 'портрет'
          : 'альбом'
        : portrait
          ? 'portrait'
          : 'wide';
      lines.push('', [scene, mode, orientation, '×' + ratio.toFixed(2)].join(' '));
      if (events.length)
        lines.push(
          events.map((e) => (this.ru ? labels[e] : e)).join('+') +
            ' ' +
            (transitionMs?.toFixed(1) ?? '…'),
        );
      if (!intervals.length) continue;
      const { p50, p95, p99, missedPercent } = frameStats(intervals, hz);
      lines.push(
        'n=' + intervals.length + ' · ≈' + missedPercent.toFixed(1) + '%',
        'p50 ' + p50.toFixed(1) + ' p95 ' + p95.toFixed(1) + ' p99 ' + p99.toFixed(1),
      );
    }
    this.output.value = lines.join('\n');
    this.output.scrollTop = this.output.scrollHeight;
  }

  setVisible(visible: boolean) {
    this.element.style.display = visible ? 'grid' : 'none';
    if (visible) this.refresh();
  }

  dispose() {
    this.listeners.abort();
  }
}
