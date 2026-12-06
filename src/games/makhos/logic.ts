import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * หมากฮอส (Thai checkers) rules, pure and unit-tested. See README.md.
 * 8×8 board, play on the dark squares, eight men each on the two nearest rows.
 * Men step one square diagonally forward and capture forward by jumping. Captures are
 * compulsory and a capturing piece must keep capturing while it can (any sequence may be
 * chosen). A man reaching the far row becomes a king (ฮอส), which flies any distance
 * diagonally; when it captures it must land on the square right behind the captured piece,
 * and may turn to capture again from there. No moves on your turn = you lose.
 */
export const N = 8;
export type Side = 0 | 1;

export interface Piece {
  id: number;
  side: Side;
  king: boolean;
}

export interface Rules {
  /** Men may also capture backwards (a common house rule). */
  backCapture: boolean;
}

export interface State {
  board: (Piece | null)[];
  turn: Side;
  /** Square of a piece in the middle of a capture sequence (it must go on). */
  chain: number | null;
  /** Moves in a row with no capture and no man moving (for the draw rule). */
  quiet: number;
}

export interface Move {
  from: number;
  to: number;
  /** Square of the captured piece. */
  captured?: number;
}

/** No capture and no man moved for this many moves in a row = draw. */
export const DRAW_AFTER = 40;

export const rc = (i: number) => [Math.floor(i / N), i % N] as const;
export const idx = (r: number, c: number) => r * N + c;
const inside = (r: number, c: number) => r >= 0 && r < N && c >= 0 && c < N;
export const dark = (i: number) => {
  const [r, c] = rc(i);
  return (r + c) % 2 === 1;
};
/** Side 0 sits at the bottom and moves up (row −1); side 1 moves down. */
export const forward = (side: Side) => (side === 0 ? -1 : 1);

/** Starting position: side 1 on rows 0–1, side 0 on rows 6–7. */
export function newGame(first: Side = 0): State {
  const board: (Piece | null)[] = Array(N * N).fill(null);
  let id = 1;
  for (let i = 0; i < N * N; i++) {
    if (!dark(i)) continue;
    const r = rc(i)[0];
    if (r <= 1) board[i] = { id: id++, side: 1, king: false };
    else if (r >= N - 2) board[i] = { id: id++, side: 0, king: false };
  }
  return { board, turn: first, chain: null, quiet: 0 };
}

const DIAGS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

/** Captures available to the piece on `from`. */
export function capturesFrom(s: State, from: number, rules: Rules): Move[] {
  const p = s.board[from];
  if (!p) return [];
  const [r, c] = rc(from);
  const out: Move[] = [];
  for (const [dr, dc] of DIAGS) {
    if (!p.king) {
      if (!rules.backCapture && dr !== forward(p.side)) continue;
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + 2 * dr;
      const lc = c + 2 * dc;
      if (!inside(lr, lc)) continue;
      const mid = s.board[idx(mr, mc)];
      if (mid && mid.side !== p.side && !s.board[idx(lr, lc)])
        out.push({ from, to: idx(lr, lc), captured: idx(mr, mc) });
    } else {
      // Fly over empty squares to the first piece; it must be an enemy with an empty square right behind.
      let k = 1;
      while (inside(r + k * dr, c + k * dc) && !s.board[idx(r + k * dr, c + k * dc)]) k++;
      const er = r + k * dr;
      const ec = c + k * dc;
      const lr = er + dr;
      const lc = ec + dc;
      if (!inside(er, ec) || !inside(lr, lc)) continue;
      const enemy = s.board[idx(er, ec)];
      if (enemy && enemy.side !== p.side && !s.board[idx(lr, lc)])
        out.push({ from, to: idx(lr, lc), captured: idx(er, ec) });
    }
  }
  return out;
}

/** Plain moves for the piece on `from`. */
function stepsFrom(s: State, from: number): Move[] {
  const p = s.board[from];
  if (!p) return [];
  const [r, c] = rc(from);
  const out: Move[] = [];
  for (const [dr, dc] of DIAGS) {
    if (!p.king && dr !== forward(p.side)) continue;
    for (let k = 1; inside(r + k * dr, c + k * dc); k++) {
      const to = idx(r + k * dr, c + k * dc);
      if (s.board[to]) break;
      out.push({ from, to });
      if (!p.king) break;
    }
  }
  return out;
}

/** Every legal move for the side to move (captures only, if there are any). */
export function legalMoves(s: State, rules: Rules): Move[] {
  if (s.chain !== null) return capturesFrom(s, s.chain, rules);
  const mine = s.board.flatMap((p, i) => (p && p.side === s.turn ? [i] : []));
  const caps = mine.flatMap((i) => capturesFrom(s, i, rules));
  if (caps.length) return caps;
  return mine.flatMap((i) => stepsFrom(s, i));
}

export interface Applied {
  state: State;
  promoted: boolean;
  /** The same piece must capture again. */
  continues: boolean;
}

/** Play a move (the caller passes one from legalMoves). */
export function applyMove(s: State, m: Move, rules: Rules): Applied {
  const board = [...s.board];
  const piece = { ...board[m.from]! };
  board[m.from] = null;
  if (m.captured !== undefined) board[m.captured] = null;
  board[m.to] = piece;
  let next: State = { ...s, board };
  if (m.captured !== undefined && capturesFrom(next, m.to, rules).length > 0) {
    return { state: { ...next, chain: m.to, quiet: 0 }, promoted: false, continues: true };
  }
  const farRow = piece.side === 0 ? 0 : N - 1;
  const promoted = !piece.king && rc(m.to)[0] === farRow;
  if (promoted) board[m.to] = { ...piece, king: true };
  const resetQuiet = m.captured !== undefined || !piece.king;
  next = {
    board,
    turn: (1 - s.turn) as Side,
    chain: null,
    quiet: resetQuiet ? 0 : s.quiet + 1,
  };
  return { state: next, promoted, continues: false };
}

export type Outcome = { kind: 'win'; side: Side } | { kind: 'draw' } | null;

export function outcome(s: State, rules: Rules): Outcome {
  if (legalMoves(s, rules).length === 0) return { kind: 'win', side: (1 - s.turn) as Side };
  if (s.quiet >= DRAW_AFTER) return { kind: 'draw' };
  return null;
}

export function count(s: State, side: Side): { men: number; kings: number } {
  let men = 0;
  let kings = 0;
  for (const p of s.board) {
    if (!p || p.side !== side) continue;
    if (p.king) kings++;
    else men++;
  }
  return { men, kings };
}

// --- Bot: alpha-beta search -----------------------------------------------------------------

export type Level = 'easy' | 'normal' | 'hard';
const DEPTH: Record<Level, number> = { easy: 1, normal: 3, hard: 5 };
/** Positions a bot may look at per move, so a crowded board of kings never stalls the game. */
const BUDGET = 120_000;
let nodes = 0;
let limit = BUDGET;

/** Material and position from `side`'s point of view. */
function evaluate(s: State, side: Side): number {
  let v = 0;
  for (let i = 0; i < s.board.length; i++) {
    const p = s.board[i];
    if (!p) continue;
    const [r, c] = rc(i);
    let w = p.king ? 32 : 10;
    if (!p.king) w += (p.side === 0 ? N - 1 - r : r) * 0.6; // closer to promotion
    if (c >= 2 && c <= 5 && r >= 2 && r <= 5) w += 0.5; // centre
    v += p.side === side ? w : -w;
  }
  return v;
}

function search(s: State, rules: Rules, depth: number, alpha: number, beta: number, side: Side): number {
  const moves = legalMoves(s, rules);
  if (moves.length === 0) return s.turn === side ? -1000 - depth : 1000 + depth;
  if (s.quiet >= DRAW_AFTER) return 0;
  nodes++;
  if (depth <= 0 || nodes > limit) return evaluate(s, side);
  const maximize = s.turn === side;
  let best = maximize ? -Infinity : Infinity;
  for (const m of moves) {
    const a = applyMove(s, m, rules);
    // A capture sequence continues without using up depth.
    const v = search(a.state, rules, a.continues ? depth : depth - 1, alpha, beta, side);
    if (maximize) {
      best = Math.max(best, v);
      alpha = Math.max(alpha, v);
    } else {
      best = Math.min(best, v);
      beta = Math.min(beta, v);
    }
    if (beta <= alpha) break;
  }
  return best;
}

export function botMove(s: State, rules: Rules, level: Level, rng: SeededRng): Move {
  const moves = legalMoves(s, rules);
  if (level === 'easy' && rng.chance(0.35)) return rng.pick(moves);
  const side = s.turn;
  let best = -Infinity;
  // Share the budget fairly between the candidate moves.
  limit = Math.max(2000, Math.floor(BUDGET / moves.length));
  let pick: Move[] = [];
  for (const m of rng.shuffle(moves)) {
    nodes = 0;
    const a = applyMove(s, m, rules);
    const v = search(
      a.state,
      rules,
      a.continues ? DEPTH[level] : DEPTH[level] - 1,
      -Infinity,
      Infinity,
      side,
    );
    if (v > best + 1e-9) {
      best = v;
      pick = [m];
    } else if (Math.abs(v - best) < 1e-9) pick.push(m);
  }
  return rng.pick(pick);
}

export function buildResult(totals: Readonly<Record<string, number>>, draws: number): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats: { draws } };
}
