import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * X O rules (pure, unit-tested). See README.md.
 * Players take turns marking cells; a straight line of `win` marks (row, column or
 * diagonal) wins. Twists: gravity (marks drop to the lowest empty cell of a column, like
 * a stacking game) and vanish (each player keeps only their newest few marks).
 */
export type Mark = 0 | 1;
export type Cell = Mark | null;
export type Level = 'easy' | 'normal' | 'hard';

export interface Spec {
  size: number;
  win: number;
  gravity: boolean;
  /** Max marks each player keeps on the board (the oldest vanishes); 0 = no limit. */
  keep: number;
}

export interface State {
  cells: Cell[];
  /** Cells each player marked, oldest first (for the vanish twist). */
  history: [number[], number[]];
  turn: Mark;
}

/** Board size → marks in a row needed to win. */
export const WIN_FOR: Record<number, number> = { 3: 3, 6: 4, 9: 5 };

export function makeSpec(size: number, gravity: boolean, vanish: boolean): Spec {
  const win = WIN_FOR[size] ?? 3;
  return { size, win, gravity, keep: vanish ? (size === 3 ? 3 : win + 2) : 0 };
}

export function newState(spec: Spec, first: Mark): State {
  return { cells: Array<Cell>(spec.size * spec.size).fill(null), history: [[], []], turn: first };
}

/** Every line of `win` cells on the board, as cell indexes. */
export function allLines(size: number, win: number): number[][] {
  const out: number[][] = [];
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      for (const [dr, dc] of dirs) {
        const er = r + dr! * (win - 1);
        const ec = c + dc! * (win - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        out.push(Array.from({ length: win }, (_, k) => (r + dr! * k) * size + (c + dc! * k)));
      }
  return out;
}

const lineCache = new Map<string, number[][]>();
function lines(spec: Spec) {
  const key = `${spec.size}:${spec.win}`;
  let l = lineCache.get(key);
  if (!l) lineCache.set(key, (l = allLines(spec.size, spec.win)));
  return l;
}

export function winner(cells: readonly Cell[], spec: Spec): { mark: Mark; line: number[] } | null {
  for (const line of lines(spec)) {
    const m = cells[line[0]!];
    if (m !== null && m !== undefined && line.every((i) => cells[i] === m)) return { mark: m, line };
  }
  return null;
}

export const full = (cells: readonly Cell[]) => cells.every((c) => c !== null);

/** Cells that can be marked now (with gravity: the lowest empty cell of each column). */
export function legalMoves(s: State, spec: Spec): number[] {
  const { size } = spec;
  if (!spec.gravity) return s.cells.flatMap((c, i) => (c === null ? [i] : []));
  const out: number[] = [];
  for (let col = 0; col < size; col++)
    for (let row = size - 1; row >= 0; row--) {
      const i = row * size + col;
      if (s.cells[i] === null) {
        out.push(i);
        break;
      }
    }
  return out;
}

/** With gravity, a tap anywhere in a column lands in its lowest empty cell. */
export function targetFor(s: State, spec: Spec, tapped: number): number | null {
  if (!spec.gravity) return s.cells[tapped] === null ? tapped : null;
  const col = tapped % spec.size;
  return legalMoves(s, spec).find((i) => i % spec.size === col) ?? null;
}

/** Drop marks down into empty cells below them (gravity, after a mark vanished). */
function settle(cells: Cell[], size: number): Cell[] {
  const out = [...cells];
  for (let col = 0; col < size; col++) {
    const stack: Cell[] = [];
    for (let row = size - 1; row >= 0; row--) {
      const v = out[row * size + col]!;
      if (v !== null) stack.push(v);
    }
    for (let row = size - 1, k = 0; row >= 0; row--, k++) out[row * size + col] = stack[k] ?? null;
  }
  return out;
}

export interface Placed {
  state: State;
  /** The cell whose mark vanished, if any. */
  vanished: number | null;
}

/** Mark cell `i` for the player to move, then hand the turn over. */
export function place(s: State, spec: Spec, i: number): Placed {
  const p = s.turn;
  let cells = [...s.cells];
  cells[i] = p;
  const history: [number[], number[]] = [[...s.history[0]], [...s.history[1]]];
  history[p].push(i);
  let vanished: number | null = null;
  // The oldest mark goes, unless this move just won.
  if (spec.keep > 0 && history[p].length > spec.keep && !winner(cells, spec)) {
    vanished = history[p].shift()!;
    cells[vanished] = null;
    if (spec.gravity) {
      const before = cells;
      cells = settle(cells, spec.size);
      // Marks moved: rebuild both histories' positions column by column.
      if (cells.some((c, k) => c !== before[k])) {
        for (const q of [0, 1] as const)
          history[q] = history[q].map((idx) => {
            const col = idx % spec.size;
            let row = Math.floor(idx / spec.size);
            if (row < Math.floor(vanished! / spec.size) && col === vanished! % spec.size) row += 1;
            return row * spec.size + col;
          });
      }
    }
  }
  return { state: { cells, history, turn: (1 - p) as Mark }, vanished };
}

export type Outcome = { kind: 'win'; mark: Mark; line: number[] } | { kind: 'draw' } | null;

export function outcome(s: State, spec: Spec): Outcome {
  const w = winner(s.cells, spec);
  if (w) return { kind: 'win', ...w };
  if (legalMoves(s, spec).length === 0) return { kind: 'draw' };
  return null;
}

// --- Bot ---------------------------------------------------------------------------------

/** Results of 3×3 positions already searched (there are only a few thousand). */
const memo = new Map<string, number>();

/** Perfect play on a plain 3×3 board (minimax with depth preference). */
function minimax(cells: Cell[], spec: Spec, me: Mark, turn: Mark, depth: number): number {
  const key = `${me}${turn}${depth}${cells.map((c) => (c === null ? '.' : c)).join('')}`;
  const known = memo.get(key);
  if (known !== undefined) return known;
  const v = minimaxRaw(cells, spec, me, turn, depth);
  memo.set(key, v);
  return v;
}

function minimaxRaw(cells: Cell[], spec: Spec, me: Mark, turn: Mark, depth: number): number {
  const w = winner(cells, spec);
  if (w) return w.mark === me ? 10 - depth : depth - 10;
  if (full(cells)) return 0;
  let best = turn === me ? -Infinity : Infinity;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== null) continue;
    cells[i] = turn;
    const v = minimax(cells, spec, me, (1 - turn) as Mark, depth + 1);
    cells[i] = null;
    best = turn === me ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}

/** How promising cell `i` is for `p`: open lines it builds and opponent lines it blocks. */
function heuristic(s: State, spec: Spec, i: number, p: Mark): number {
  let score = 0;
  for (const line of lines(spec)) {
    if (!line.includes(i)) continue;
    let mine = 0;
    let theirs = 0;
    for (const k of line) {
      if (s.cells[k] === p) mine++;
      else if (s.cells[k] !== null) theirs++;
    }
    if (theirs === 0) score += 4 ** mine;
    if (mine === 0) score += 0.8 * 4 ** theirs;
  }
  // Slight preference for the centre.
  const c = (spec.size - 1) / 2;
  const r = Math.floor(i / spec.size);
  const col = i % spec.size;
  return score - 0.01 * (Math.abs(r - c) + Math.abs(col - c));
}

/** The bot's move: win, block, then perfect (3×3, hard) or heuristic play; easy is often random. */
export function botMove(s: State, spec: Spec, level: Level, rng: SeededRng): number {
  const moves = legalMoves(s, spec);
  const me = s.turn;
  const them = (1 - me) as Mark;
  if (level === 'easy' && rng.chance(0.5)) return rng.pick(moves);
  const winsFor = (p: Mark) =>
    moves.find((i) => {
      const cells = [...s.cells];
      cells[i] = p;
      return winner(cells, spec)?.mark === p;
    });
  const win = winsFor(me);
  if (win !== undefined) return win;
  const block = winsFor(them);
  if (block !== undefined && !(level === 'easy' && rng.chance(0.5))) return block;
  if (level === 'hard' && spec.size === 3 && !spec.gravity && spec.keep === 0) {
    let best = -Infinity;
    let pick: number[] = [];
    for (const i of moves) {
      const cells = [...s.cells];
      cells[i] = me;
      const v = minimax(cells, spec, me, them, 1);
      if (v > best) {
        best = v;
        pick = [i];
      } else if (v === best) pick.push(i);
    }
    return rng.pick(pick);
  }
  const noise = level === 'normal' ? 0.35 : 0.05;
  let best = -Infinity;
  let pick = moves[0]!;
  for (const i of moves) {
    const v = heuristic(s, spec, i, me) * (1 + noise * rng.next());
    if (v > best) {
      best = v;
      pick = i;
    }
  }
  return pick;
}

export function buildResult(totals: Readonly<Record<string, number>>, draws: number): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats: { draws } };
}
