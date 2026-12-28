import { STEPS_PER_BAR } from '@/music/composition/score';
import { parseNote } from '@/music/composition/theory';

/**
 * Processes that write lines in the score's notation (sixteenths, `.` a rest), for tracks built
 * on a process rather than a tune (5.6): a short cell turning over a beat of a different length,
 * so it lands somewhere new every time; a cell that grows and shrinks; rhythms spread as evenly
 * as they can be. A process gives a line that keeps changing from few notes, which a melody
 * written note by note does not.
 */

/** One stretch of a line: a cell of notes played for some bars over one chord. */
export interface Stretch {
  cell: readonly string[];
  bars: number;
}

/**
 * A cell turning over and over in sixteenths, through stretches of bars — each with its own
 * cell, as the chords change — never restarting at a bar line: a five-note cell over four
 * beats lands its first note somewhere new every bar.
 * @param rhythm which sixteenths of a bar sound (true) and which rest; all of them if left out
 */
export function cycle(stretches: readonly Stretch[], rhythm?: readonly boolean[]): string {
  let turn = 0;
  const bars: string[] = [];
  for (const { cell, bars: count } of stretches) {
    for (let bar = 0; bar < count; bar++) {
      const tokens: string[] = [];
      for (let s = 0; s < STEPS_PER_BAR; s++) {
        if (rhythm && !rhythm[s % rhythm.length]) {
          tokens.push('.');
          continue;
        }
        tokens.push(cell[turn % cell.length]);
        turn++;
      }
      bars.push(tokens.join(' '));
    }
  }
  return bars.join(' | ');
}

/**
 * Additive process, after Philip Glass: each bar the cell plays one note longer — the first
 * `sizes[i]` notes of `notes` — so the phrase keeps reshaping itself as it grows and shrinks.
 */
export function additive(notes: readonly string[], sizes: readonly number[]): string {
  return sizes
    .map((size) => {
      const cell = notes.slice(0, size);
      return Array.from({ length: STEPS_PER_BAR }, (_, s) => cell[s % cell.length]).join(' ');
    })
    .join(' | ');
}

/**
 * The Euclidean rhythm: `pulses` hits spread as evenly as they can be over `steps`, turned by
 * `rotate` — the rhythm under much of West African music, son clave and techno alike.
 */
export function euclid(pulses: number, steps: number, rotate = 0): boolean[] {
  return Array.from(
    { length: steps },
    (_, i) => (((i + rotate) % steps) * pulses) % steps < pulses,
  );
}

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * A line moved by `semitones`, in the score's notation: notes moved, holds and rests kept.
 * Notes come out with sharps, which suit the sharp keys the soundtrack transposes into.
 */
export function transpose(line: string, semitones: number): string {
  return line.replace(/\b([A-G][#b]?)(-?\d)\b/g, (name) => {
    const midi = parseNote(name) + semitones;
    return `${SHARP_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
  });
}

/**
 * A cell on a pulse that ignores the bar: a note every `every` sixteenths, counted from the
 * start of the line (plus `offset`), so a pulse of three crosses the four beats — three against
 * four, a hocket's pulse — and lands somewhere new each bar. The cell changes with the
 * stretches, its notes running on through them.
 */
export function pulse(stretches: readonly Stretch[], every: number, offset = 0): string {
  let turn = 0;
  let step = 0;
  const bars: string[] = [];
  for (const { cell, bars: count } of stretches) {
    for (let bar = 0; bar < count; bar++) {
      const tokens: string[] = [];
      for (let s = 0; s < STEPS_PER_BAR; s++, step++) {
        const isOn = step >= offset && (step - offset) % every === 0;
        tokens.push(isOn ? cell[turn++ % cell.length] : '.');
      }
      bars.push(tokens.join(' '));
    }
  }
  return bars.join(' | ');
}
