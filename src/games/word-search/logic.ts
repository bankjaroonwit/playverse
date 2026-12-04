import type { SeededRng } from '@/core/services';

/**
 * Word Search rules (pure, unit-tested). See README.md.
 * Words from one category are hidden in a letter grid; drag across a word to find it.
 * Thai words are placed by grapheme cluster (one cell = one consonant with its marks).
 */
export type Cell = readonly [row: number, col: number];
export type Dir = readonly [dr: number, dc: number];

/** Easy: left-to-right, top-to-bottom and the two forward diagonals. */
export const EASY_DIRS: readonly Dir[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
];
/** Hard: all eight directions, so words can also run backwards. */
export const HARD_DIRS: readonly Dir[] = [...EASY_DIRS, [0, -1], [-1, 0], [-1, -1], [1, -1]];

export interface Placed {
  /** Index into the words given to buildGrid. */
  word: number;
  cells: Cell[];
}

export interface Grid {
  size: number;
  letters: string[][];
  placed: Placed[];
}

/**
 * Hide `words` (each already split into tiles) in a size × size grid. Longest words go
 * first; words may cross where they share a letter. A word that does not fit is left
 * out. Empty cells are filled from `filler`.
 */
export function buildGrid(
  rng: SeededRng,
  words: readonly (readonly string[])[],
  size: number,
  dirs: readonly Dir[],
  filler: readonly string[],
): Grid {
  const letters: (string | null)[][] = Array.from({ length: size }, () =>
    Array<string | null>(size).fill(null),
  );
  const placed: Placed[] = [];
  const order = words.map((_, i) => i).sort((a, b) => words[b]!.length - words[a]!.length);
  for (const wi of order) {
    const w = words[wi]!;
    if (w.length > size || w.length === 0) continue;
    for (let attempt = 0; attempt < 300; attempt++) {
      const [dr, dc] = rng.pick(dirs);
      const r0 = rng.int(0, size - 1);
      const c0 = rng.int(0, size - 1);
      const cells: Cell[] = w.map((_, k) => [r0 + dr * k, c0 + dc * k] as const);
      const fits = cells.every(([r, c], k) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return false;
        const here = letters[r]![c];
        return here === null || here === w[k];
      });
      if (!fits) continue;
      cells.forEach(([r, c], k) => (letters[r]![c] = w[k]!));
      placed.push({ word: wi, cells });
      break;
    }
  }
  const grid = letters.map((row) => row.map((ch) => ch ?? rng.pick(filler)));
  return { size, letters: grid, placed: placed.sort((a, b) => a.word - b.word) };
}

/** Cells from `a` to `b` if they lie on a straight line (row, column or diagonal). */
export function lineCells(a: Cell, b: Cell): Cell[] | null {
  const dr = b[0] - a[0];
  const dc = b[1] - a[1];
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const n = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  return Array.from({ length: n + 1 }, (_, k) => [a[0] + sr * k, a[1] + sc * k] as const);
}

/**
 * The cell a drag is aiming at: snaps the end point onto the nearest straight line
 * from the start, so a slightly wobbly diagonal still counts.
 */
export function snapEnd(start: Cell, row: number, col: number, size: number): Cell {
  const dr = row - start[0];
  const dc = col - start[1];
  const n = Math.max(Math.abs(dr), Math.abs(dc));
  if (n === 0) return start;
  const angle = Math.atan2(dr, dc);
  const step = Math.round(angle / (Math.PI / 4));
  const sr = Math.round(Math.sin((step * Math.PI) / 4));
  const sc = Math.round(Math.cos((step * Math.PI) / 4));
  // Walk n steps but stay inside the grid.
  let k = n;
  while (k > 0) {
    const r = start[0] + sr * k;
    const c = start[1] + sc * k;
    if (r >= 0 && c >= 0 && r < size && c < size) break;
    k--;
  }
  return [start[0] + sr * k, start[1] + sc * k];
}

/**
 * Which unfound word the selected cells spell, read in either direction, or -1.
 * Matching is by letters, so a word that also appears by chance elsewhere counts too.
 */
export function matchWord(
  letters: readonly (readonly string[])[],
  selection: readonly Cell[],
  words: readonly (readonly string[])[],
  found: ReadonlySet<number>,
  candidates: readonly number[],
): number {
  if (selection.length < 2) return -1;
  const s = selection.map(([r, c]) => letters[r]![c]!).join('\u0000');
  const rev = [...selection]
    .reverse()
    .map(([r, c]) => letters[r]![c]!)
    .join('\u0000');
  for (const i of candidates) {
    if (found.has(i)) continue;
    const w = words[i]!.join('\u0000');
    if (w === s || w === rev) return i;
  }
  return -1;
}

/** 10 points a letter; finding everything adds 3 points per second left. */
export const wordPoints = (tileCount: number) => 10 * tileCount;
export const clearBonus = (msLeft: number) => 3 * Math.ceil(Math.max(0, msLeft) / 1000);
