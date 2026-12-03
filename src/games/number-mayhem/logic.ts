import type { SeededRng } from '@/core/services';

/**
 * Number Mayhem rules (pure, unit-tested). See README.md.
 * A grid of number tiles and a TARGET. Draw a chain of touching tiles (diagonals count)
 * that adds up to exactly the target: the tiles pop, new ones drop in, the clock gains
 * time. Longer chains and streaks score more. Our own design — not a merge/slide game.
 */
export const COLS = 5;
export const ROWS = 6;
export const TIME_BONUS_MS = 2000;

export interface Tile {
  id: number;
  v: number;
  /** Doubles the points of any chain it is part of. */
  x2: boolean;
}

let nextId = 1;

/** Small numbers are more common so chains have choices. Negatives only with the modifier. */
export function makeTile(rng: SeededRng, negatives: boolean): Tile {
  const r = rng.next();
  let v: number;
  if (negatives && r < 0.12) v = -rng.int(1, 3);
  else v = rng.pick([1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9]);
  return { id: nextId++, v, x2: rng.chance(0.06) };
}

export function makeGrid(rng: SeededRng, negatives: boolean): Tile[] {
  return Array.from({ length: COLS * ROWS }, () => makeTile(rng, negatives));
}

export function makeTarget(rng: SeededRng, solved: number, big: boolean): number {
  const lo = big ? 14 : 8;
  const hi = (big ? 24 : 15) + Math.min(8, Math.floor(solved / 3));
  return rng.int(lo, hi);
}

/** Touching on the 8-neighbour grid. */
export function adjacent(a: number, b: number): boolean {
  const ar = Math.floor(a / COLS);
  const br = Math.floor(b / COLS);
  return a !== b && Math.abs(ar - br) <= 1 && Math.abs((a % COLS) - (b % COLS)) <= 1;
}

export function chainSum(grid: readonly Tile[], chain: readonly number[]): number {
  return chain.reduce((s, i) => s + grid[i]!.v, 0);
}

/** What happens when `cell` is tapped/dragged onto with the current chain. */
export function extendChain(chain: readonly number[], cell: number): number[] {
  if (chain.length === 0) return [cell];
  const last = chain[chain.length - 1]!;
  if (cell === last) return chain.slice(0, -1); // step back
  if (chain.length >= 2 && cell === chain[chain.length - 2]) return chain.slice(0, -1); // drag back
  if (chain.includes(cell)) return [...chain];
  if (adjacent(last, cell)) return [...chain, cell];
  return [cell]; // start again somewhere else
}

/**
 * Points: target × chain length, ×2 for a doubling tile, plus 10% per streak step.
 */
export function chainScore(target: number, length: number, doubled: boolean, streak: number): number {
  return Math.round(target * length * (doubled ? 2 : 1) * (1 + 0.1 * streak));
}

/** Remove chain cells; tiles above fall down; new tiles fill the top. */
export function collapse(
  grid: readonly Tile[],
  cleared: readonly number[],
  rng: SeededRng,
  negatives: boolean,
): Tile[] {
  const gone = new Set(cleared);
  const out: Tile[] = new Array(grid.length);
  for (let c = 0; c < COLS; c++) {
    const keep: Tile[] = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      const i = r * COLS + c;
      if (!gone.has(i)) keep.push(grid[i]!);
    }
    for (let r = ROWS - 1, k = 0; r >= 0; r--, k++) out[r * COLS + c] = keep[k] ?? makeTile(rng, negatives);
  }
  return out;
}

/** Is there at least one chain on the board that hits the target? (depth-limited search) */
export function hasSolution(grid: readonly Tile[], target: number, maxLen = 6): boolean {
  const seen = new Set<number>();
  const dfs = (cell: number, sum: number, len: number): boolean => {
    if (sum === target && len >= 2) return true;
    if (len >= maxLen) return false;
    for (let n = 0; n < grid.length; n++) {
      if (seen.has(n) || !adjacent(cell, n)) continue;
      seen.add(n);
      if (dfs(n, sum + grid[n]!.v, len + 1)) return true;
      seen.delete(n);
    }
    return false;
  };
  for (let i = 0; i < grid.length; i++) {
    seen.clear();
    seen.add(i);
    if (dfs(i, grid[i]!.v, 1)) return true;
  }
  return false;
}

/** A target that the current board can actually make (falls back to a fresh roll). */
export function solvableTarget(rng: SeededRng, grid: readonly Tile[], solved: number, big: boolean): number {
  for (let i = 0; i < 12; i++) {
    const t = makeTarget(rng, solved, big);
    if (hasSolution(grid, t)) return t;
  }
  return makeTarget(rng, solved, big);
}
