interface Row {
  start: number;
  step: number;
  count: number;
}

/** Place a regular row in scene pixels without accumulating rounding error. */
export function placeRow(row: Row, place: (x: number, index: number) => void): void {
  for (let i = 0; i < row.count; i++) place(row.start + i * row.step, i);
}

interface Stand {
  start: number;
  end: number;
  step: number;
  spread: number;
}

/** Sample spacing after each object so its details and the next gap share one seeded stream. */
export function scatterRow(row: Stand, random: () => number, place: (x: number) => void): void {
  if (row.step <= 0 || row.spread < 0) throw new RangeError('Invalid spacing');
  for (let x = row.start; x < row.end; x += row.step + random() * row.spread) place(x);
}
