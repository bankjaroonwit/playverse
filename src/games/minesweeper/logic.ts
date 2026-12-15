import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Minesweeper board rules (pure, unit-tested). Cells are stored row by row.
 * Mines are placed on the first reveal, never on that cell or its neighbours,
 * so the first tap always opens an area.
 */
export type Size = 'small' | 'medium' | 'large';

export const BOARDS: Record<Size, { rows: number; cols: number; mines: number }> = {
  small: { rows: 10, cols: 8, mines: 12 },
  medium: { rows: 14, cols: 10, mines: 24 },
  large: { rows: 18, cols: 12, mines: 42 },
};

export interface Cell {
  mine: boolean;
  /** Mines around this cell. */
  n: number;
  open: boolean;
  flag: boolean;
}

export interface Board {
  rows: number;
  cols: number;
  mines: number;
  cells: Cell[];
  /** Mines are placed on the first reveal. */
  placed: boolean;
}

/** "More mines" troublemaker: this many times the usual mines. */
export const MORE_MINES = 1.4;

export function emptyBoard(size: Size, moreMines = false): Board {
  const { rows, cols, mines } = BOARDS[size];
  return {
    rows,
    cols,
    mines: moreMines ? Math.round(mines * MORE_MINES) : mines,
    cells: Array.from({ length: rows * cols }, () => ({ mine: false, n: 0, open: false, flag: false })),
    placed: false,
  };
}

export function neighbors(b: Board, i: number): number[] {
  const r = Math.floor(i / b.cols);
  const c = i % b.cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < b.rows && cc >= 0 && cc < b.cols) out.push(rr * b.cols + cc);
    }
  return out;
}

/** Place the mines anywhere but `safe` and its neighbours, and count each cell's neighbours. */
export function placeMines(rng: SeededRng, b: Board, safe: number): Board {
  const keepClear = new Set([safe, ...neighbors(b, safe)]);
  let spots = b.cells.map((_, i) => i).filter((i) => !keepClear.has(i));
  // Tiny boards: at least keep the tapped cell itself clear.
  if (spots.length < b.mines) spots = b.cells.map((_, i) => i).filter((i) => i !== safe);
  const mines = new Set(rng.shuffle(spots).slice(0, b.mines));
  const cells = b.cells.map((c, i) => ({ ...c, mine: mines.has(i), n: 0 }));
  const board = { ...b, cells, placed: true };
  for (let i = 0; i < cells.length; i++)
    cells[i]!.n = neighbors(board, i).filter((j) => cells[j]!.mine).length;
  return board;
}

export interface RevealResult {
  board: Board;
  /** Safe cells opened by this move. */
  opened: number;
  /** The cell that blew up, if any. */
  boom: number | null;
}

/** Open cells (and flood-fill from zeros). Flagged and open cells are left alone. */
function open(b: Board, start: number[]): RevealResult {
  const cells = b.cells.map((c) => ({ ...c }));
  const board = { ...b, cells };
  let opened = 0;
  let boom: number | null = null;
  const stack = [...start];
  while (stack.length) {
    const i = stack.pop()!;
    const c = cells[i]!;
    if (c.open || c.flag) continue;
    c.open = true;
    if (c.mine) {
      boom ??= i;
      continue;
    }
    opened++;
    if (c.n === 0) for (const j of neighbors(board, i)) if (!cells[j]!.open) stack.push(j);
  }
  return { board, opened, boom };
}

export function reveal(rng: SeededRng, b: Board, i: number): RevealResult {
  const cell = b.cells[i];
  if (!cell || cell.open || cell.flag) return { board: b, opened: 0, boom: null };
  const placed = b.placed ? b : placeMines(rng, b, i);
  return open(placed, [i]);
}

/** On an open number whose flags are all placed: open the rest of its neighbours. */
export function chord(b: Board, i: number): RevealResult {
  const cell = b.cells[i];
  if (!cell || !cell.open || cell.mine || cell.n === 0) return { board: b, opened: 0, boom: null };
  const around = neighbors(b, i);
  const flags = around.filter((j) => b.cells[j]!.flag).length;
  if (flags !== cell.n) return { board: b, opened: 0, boom: null };
  return open(
    b,
    around.filter((j) => !b.cells[j]!.open && !b.cells[j]!.flag),
  );
}

export function toggleFlag(b: Board, i: number): Board {
  const cell = b.cells[i];
  if (!cell || cell.open) return b;
  return { ...b, cells: b.cells.map((c, j) => (j === i ? { ...c, flag: !c.flag } : c)) };
}

/** Safe cells still closed: 0 means the board is cleared. */
export function safeLeft(b: Board): number {
  return b.cells.filter((c) => !c.mine && !c.open).length;
}

/** A random closed cell that is not flagged (for the "itchy finger" troublemaker), or null. */
export function randomClosed(rng: SeededRng, b: Board): number | null {
  const closed = b.cells.flatMap((c, i) => (!c.open && !c.flag ? [i] : []));
  return closed.length ? rng.pick(closed) : null;
}

/** A mine nobody has flagged yet (for the "lucky clover" troublemaker), or null. */
export function hiddenMine(rng: SeededRng, b: Board): number | null {
  const mines = b.cells.flatMap((c, i) => (c.mine && !c.flag && !c.open ? [i] : []));
  return mines.length ? rng.pick(mines) : null;
}

export function flagsPlaced(b: Board): number {
  return b.cells.filter((c) => c.flag).length;
}

/** Open every mine (shown when a solo game ends). */
export function showMines(b: Board): Board {
  return { ...b, cells: b.cells.map((c) => (c.mine && !c.flag ? { ...c, open: true } : c)) };
}

export const POINTS_PER_CELL = 10;

/** Solo: 10 per safe cell, plus a speed bonus for clearing the board. */
export function soloPoints(cellsOpened: number, cleared: boolean, seconds: number): number {
  const bonus = cleared ? Math.max(200, 1000 - Math.round(seconds) * 5) : 0;
  return cellsOpened * POINTS_PER_CELL + bonus;
}

/** Pass & play: the last player standing gets this on top. */
export const SURVIVOR_BONUS = 50;

export function buildResult(
  totals: Readonly<Record<string, number>>,
  stats: Record<string, number>,
): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats };
}
