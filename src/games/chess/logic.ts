import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';

/**
 * Chess: full rules (castling, en passant, promotion, check, mate, stalemate, the
 * fifty-move rule, threefold repetition, insufficient material) plus two optional
 * variants, King of the Hill and Three-check, and a small alpha-beta bot.
 *
 * Squares are 0…63, index = row * 8 + col, row 0 at the top (Black's back rank,
 * rank 8). Side 0 is White (bottom, moves first), side 1 is Black.
 */

export type Side = 0 | 1;
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
  type: PieceType;
  side: Side;
  /** Stable id so the UI can slide pieces. */
  id: number;
}

export interface Castling {
  wk: boolean;
  wq: boolean;
  bk: boolean;
  bq: boolean;
}

export interface Rules {
  /** King of the Hill: a king on d4, e4, d5 or e5 wins. */
  hill: boolean;
  /** Three-check: giving check three times wins. */
  threeCheck: boolean;
}

export const NO_RULES: Rules = { hill: false, threeCheck: false };

export interface State {
  board: (Piece | null)[];
  turn: Side;
  castling: Castling;
  /** Square a pawn may capture onto en passant, or null. */
  ep: number | null;
  /** Half-moves since the last capture or pawn move. */
  halfmove: number;
  /** Checks given by each side (Three-check). */
  checks: [number, number];
  /** Position keys seen so far, for threefold repetition. */
  history: string[];
}

export interface Move {
  from: number;
  to: number;
  promo?: PieceType;
  ep?: boolean;
  castle?: 'K' | 'Q';
  capture?: boolean;
}

export const rc = (i: number): [number, number] => [i >> 3, i & 7];
const sq = (r: number, c: number) => r * 8 + c;
const onBoard = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** Algebraic name of a square, e.g. 60 → "e1". */
export const squareName = (i: number) => {
  const [r, c] = rc(i);
  return 'abcdefgh'[c]! + String(8 - r);
};

const BACK: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

export function newGame(): State {
  const board: (Piece | null)[] = Array(64).fill(null);
  let id = 1;
  for (let c = 0; c < 8; c++) {
    board[sq(0, c)] = { type: BACK[c]!, side: 1, id: id++ };
    board[sq(1, c)] = { type: 'p', side: 1, id: id++ };
    board[sq(6, c)] = { type: 'p', side: 0, id: id++ };
    board[sq(7, c)] = { type: BACK[c]!, side: 0, id: id++ };
  }
  const s: State = {
    board,
    turn: 0,
    castling: { wk: true, wq: true, bk: true, bq: true },
    ep: null,
    halfmove: 0,
    checks: [0, 0],
    history: [],
  };
  s.history = [positionKey(s)];
  return s;
}

/** Load a position from FEN (used by tests). */
export function fromFen(fen: string): State {
  const [placement = '', turn = 'w', cast = '-', ep = '-', half = '0'] = fen.trim().split(/\s+/);
  const board: (Piece | null)[] = Array(64).fill(null);
  let id = 1;
  placement.split('/').forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) c += Number(ch);
      else {
        const side: Side = ch === ch.toUpperCase() ? 0 : 1;
        board[sq(r, c)] = { type: ch.toLowerCase() as PieceType, side, id: id++ };
        c++;
      }
    }
  });
  const s: State = {
    board,
    turn: turn === 'b' ? 1 : 0,
    castling: {
      wk: cast.includes('K'),
      wq: cast.includes('Q'),
      bk: cast.includes('k'),
      bq: cast.includes('q'),
    },
    ep: ep === '-' ? null : sq(8 - Number(ep[1]), ep.charCodeAt(0) - 97),
    halfmove: Number(half) || 0,
    checks: [0, 0],
    history: [],
  };
  s.history = [positionKey(s)];
  return s;
}

const LETTER: Record<PieceType, string> = { p: 'p', n: 'n', b: 'b', r: 'r', q: 'q', k: 'k' };

export function positionKey(s: State): string {
  let k = '';
  for (const p of s.board) k += p ? (p.side ? LETTER[p.type] : LETTER[p.type].toUpperCase()) : '.';
  const c = s.castling;
  return `${k}${s.turn}${+c.wk}${+c.wq}${+c.bk}${+c.bq}${s.ep ?? '-'}`;
}

// ------------------------------------------------------------------ attacks

const KNIGHT = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];
const KING = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
const ORTHO = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const DIAG = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

/** Is square `target` attacked by any piece of side `by`? */
export function attacked(board: readonly (Piece | null)[], target: number, by: Side): boolean {
  const [r, c] = rc(target);
  // Pawns: a White pawn attacks upwards, so it sits one row below the target.
  const pr = by === 0 ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    if (!onBoard(pr, c + dc)) continue;
    const p = board[sq(pr, c + dc)];
    if (p && p.side === by && p.type === 'p') return true;
  }
  for (const [dr, dc] of KNIGHT) {
    if (!onBoard(r + dr!, c + dc!)) continue;
    const p = board[sq(r + dr!, c + dc!)];
    if (p && p.side === by && p.type === 'n') return true;
  }
  for (const [dr, dc] of KING) {
    if (!onBoard(r + dr!, c + dc!)) continue;
    const p = board[sq(r + dr!, c + dc!)];
    if (p && p.side === by && p.type === 'k') return true;
  }
  const ray = (dirs: number[][], kinds: PieceType[]) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr!;
      let cc = c + dc!;
      while (onBoard(rr, cc)) {
        const p = board[sq(rr, cc)];
        if (p) {
          if (p.side === by && kinds.includes(p.type)) return true;
          break;
        }
        rr += dr!;
        cc += dc!;
      }
    }
    return false;
  };
  return ray(ORTHO, ['r', 'q']) || ray(DIAG, ['b', 'q']);
}

export function kingSquare(board: readonly (Piece | null)[], side: Side): number {
  return board.findIndex((p) => p?.type === 'k' && p.side === side);
}

export function inCheck(s: State, side: Side = s.turn): boolean {
  const k = kingSquare(s.board, side);
  return k >= 0 && attacked(s.board, k, other(side));
}

// ------------------------------------------------------------------ move generation

const PROMOS: PieceType[] = ['q', 'r', 'b', 'n'];

function pseudoMoves(s: State, capturesOnly = false): Move[] {
  const out: Move[] = [];
  const side = s.turn;
  const b = s.board;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || p.side !== side) continue;
    const [r, c] = rc(i);
    if (p.type === 'p') {
      const dir = side === 0 ? -1 : 1;
      const start = side === 0 ? 6 : 1;
      const last = side === 0 ? 0 : 7;
      const push = (to: number, capture: boolean, ep = false) => {
        if (rc(to)[0] === last) for (const promo of PROMOS) out.push({ from: i, to, promo, capture });
        else out.push({ from: i, to, capture, ep });
      };
      const one = sq(r + dir, c);
      if (!capturesOnly && onBoard(r + dir, c) && !b[one]) {
        push(one, false);
        const two = sq(r + 2 * dir, c);
        if (r === start && !b[two]) out.push({ from: i, to: two });
      } else if (capturesOnly && onBoard(r + dir, c) && !b[one] && r + dir === last) push(one, false);
      for (const dc of [-1, 1]) {
        if (!onBoard(r + dir, c + dc)) continue;
        const to = sq(r + dir, c + dc);
        const t = b[to];
        if (t && t.side !== side) push(to, true);
        else if (to === s.ep) push(to, true, true);
      }
      continue;
    }
    const steps = (dirs: number[][], slide: boolean) => {
      for (const [dr, dc] of dirs) {
        let rr = r + dr!;
        let cc = c + dc!;
        while (onBoard(rr, cc)) {
          const to = sq(rr, cc);
          const t = b[to];
          if (t) {
            if (t.side !== side) out.push({ from: i, to, capture: true });
            break;
          }
          if (!capturesOnly) out.push({ from: i, to });
          if (!slide) break;
          rr += dr!;
          cc += dc!;
        }
      }
    };
    if (p.type === 'n') steps(KNIGHT, false);
    else if (p.type === 'b') steps(DIAG, true);
    else if (p.type === 'r') steps(ORTHO, true);
    else if (p.type === 'q') steps([...ORTHO, ...DIAG], true);
    else {
      steps(KING, false);
      if (capturesOnly) continue;
      // Castling: rights, empty path, and the king may not start in, cross or land in check.
      const home = side === 0 ? 60 : 4;
      if (i !== home) continue;
      const enemy = other(side);
      const can = side === 0 ? [s.castling.wk, s.castling.wq] : [s.castling.bk, s.castling.bq];
      if (can[0] && !b[home + 1] && !b[home + 2] && b[home + 3]?.type === 'r' && b[home + 3]?.side === side)
        if (!attacked(b, home, enemy) && !attacked(b, home + 1, enemy) && !attacked(b, home + 2, enemy))
          out.push({ from: home, to: home + 2, castle: 'K' });
      if (
        can[1] &&
        !b[home - 1] &&
        !b[home - 2] &&
        !b[home - 3] &&
        b[home - 4]?.type === 'r' &&
        b[home - 4]?.side === side
      )
        if (!attacked(b, home, enemy) && !attacked(b, home - 1, enemy) && !attacked(b, home - 2, enemy))
          out.push({ from: home, to: home - 2, castle: 'Q' });
    }
  }
  return out;
}

/** The board after a move (pieces only). */
function boardAfter(b: readonly (Piece | null)[], m: Move): (Piece | null)[] {
  const n = b.slice();
  const p = n[m.from]!;
  n[m.from] = null;
  if (m.ep) n[m.to + (p.side === 0 ? 8 : -8)] = null;
  if (m.castle === 'K') {
    n[m.from + 1] = n[m.from + 3]!;
    n[m.from + 3] = null;
  } else if (m.castle === 'Q') {
    n[m.from - 1] = n[m.from - 4]!;
    n[m.from - 4] = null;
  }
  n[m.to] = m.promo ? { ...p, type: m.promo } : p;
  return n;
}

export function legalMoves(s: State, capturesOnly = false): Move[] {
  const side = s.turn;
  return pseudoMoves(s, capturesOnly).filter((m) => {
    const n = boardAfter(s.board, m);
    return !attacked(n, kingSquare(n, side), other(side));
  });
}

export function applyMove(s: State, m: Move): State {
  const p = s.board[m.from]!;
  const captured = m.ep ? s.board[m.to + (p.side === 0 ? 8 : -8)] : s.board[m.to];
  const board = boardAfter(s.board, m);
  const castling = { ...s.castling };
  if (p.type === 'k') {
    if (p.side === 0) castling.wk = castling.wq = false;
    else castling.bk = castling.bq = false;
  }
  for (const corner of [m.from, m.to]) {
    if (corner === 63) castling.wk = false;
    if (corner === 56) castling.wq = false;
    if (corner === 7) castling.bk = false;
    if (corner === 0) castling.bq = false;
  }
  const ep = p.type === 'p' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : null;
  const next: State = {
    board,
    turn: other(s.turn),
    castling,
    ep,
    halfmove: p.type === 'p' || captured ? 0 : s.halfmove + 1,
    checks: [s.checks[0], s.checks[1]],
    history: s.history,
  };
  if (inCheck(next)) next.checks[s.turn] += 1;
  next.history = [...s.history, positionKey(next)];
  return next;
}

// ------------------------------------------------------------------ outcomes

export type Outcome =
  | { kind: 'win'; side: Side; reason: 'mate' | 'hill' | 'checks' }
  | { kind: 'draw'; reason: 'stalemate' | 'fifty' | 'repeat' | 'material' }
  | null;

const HILL = [27, 28, 35, 36];

function insufficient(board: readonly (Piece | null)[]): boolean {
  const rest = board
    .map((p, i) => (p && p.type !== 'k' ? { p, i } : null))
    .filter((x): x is { p: Piece; i: number } => !!x);
  if (rest.length === 0) return true;
  if (rest.length === 1) return rest[0]!.p.type === 'n' || rest[0]!.p.type === 'b';
  // Only bishops, all on squares of one colour.
  if (rest.every((x) => x.p.type === 'b')) {
    const colours = new Set(rest.map((x) => (rc(x.i)[0] + rc(x.i)[1]) % 2));
    return colours.size === 1;
  }
  return false;
}

export function outcome(s: State, rules: Rules = NO_RULES): Outcome {
  const last = other(s.turn);
  if (rules.hill && HILL.includes(kingSquare(s.board, last)))
    return { kind: 'win', side: last, reason: 'hill' };
  if (rules.threeCheck && s.checks[last] >= 3) return { kind: 'win', side: last, reason: 'checks' };
  if (legalMoves(s).length === 0)
    return inCheck(s) ? { kind: 'win', side: last, reason: 'mate' } : { kind: 'draw', reason: 'stalemate' };
  if (s.halfmove >= 100) return { kind: 'draw', reason: 'fifty' };
  const key = s.history[s.history.length - 1];
  if (key && s.history.filter((k) => k === key).length >= 3) return { kind: 'draw', reason: 'repeat' };
  if (insufficient(s.board)) return { kind: 'draw', reason: 'material' };
  return null;
}

/** Material each side has captured, for the player chips. */
export function capturedBy(s: State, side: Side): PieceType[] {
  const start: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const left: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  for (const p of s.board) if (p && p.side !== side) left[p.type] += 1;
  const out: PieceType[] = [];
  for (const t of ['q', 'r', 'b', 'n', 'p'] as PieceType[])
    for (let k = 0; k < Math.max(0, start[t] - left[t]); k++) out.push(t);
  return out;
}

// ------------------------------------------------------------------ bot

export type Level = 'easy' | 'normal' | 'hard';

export const VALUE: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Piece-square tables from White's point of view, row 0 = rank 8.
const PST: Record<PieceType, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25,
    10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0,
    0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20,
    0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5,
    5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0,
    0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5,
    5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10,
    -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50,
    -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20,
    -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

/** Static evaluation from `side`'s point of view. */
export function evaluate(s: State, side: Side, rules: Rules = NO_RULES): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p) continue;
    const [r, c] = rc(i);
    const idx = p.side === 0 ? i : sq(7 - r, c);
    let v = VALUE[p.type] + PST[p.type][idx]!;
    if (rules.hill && p.type === 'k') v += 60 * (4 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)));
    score += p.side === side ? v : -v;
  }
  if (rules.threeCheck) score += 140 * (s.checks[side] - s.checks[other(side)]);
  return score;
}

const MATE = 100_000;
let nodes = 0;
let budget = 0;

function ordered(s: State, moves: Move[]): Move[] {
  const score = (m: Move) => {
    let v = 0;
    if (m.capture) {
      const victim = m.ep ? 'p' : (s.board[m.to]?.type ?? 'p');
      v += 10 * VALUE[victim] - VALUE[s.board[m.from]!.type];
    }
    if (m.promo) v += VALUE[m.promo];
    return v;
  };
  return moves
    .map((m) => ({ m, v: score(m) }))
    .sort((a, b) => b.v - a.v)
    .map((x) => x.m);
}

function quiesce(s: State, alpha: number, beta: number, rules: Rules, depth: number): number {
  nodes++;
  const stand = evaluate(s, s.turn, rules);
  if (stand >= beta || depth <= 0 || nodes > budget) return stand;
  if (stand > alpha) alpha = stand;
  for (const m of ordered(s, legalMoves(s, true))) {
    if (m.promo && m.promo !== 'q') continue;
    const v = -quiesce(applyMove(s, m), -beta, -alpha, rules, depth - 1);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

function negamax(
  s: State,
  depth: number,
  alpha: number,
  beta: number,
  rules: Rules,
  ply: number,
  quiet: boolean,
): number {
  nodes++;
  const last = other(s.turn);
  if (rules.hill && HILL.includes(kingSquare(s.board, last))) return -MATE + ply;
  if (rules.threeCheck && s.checks[last] >= 3) return -MATE + ply;
  if (s.halfmove >= 100) return 0;
  const moves = legalMoves(s);
  if (moves.length === 0) return inCheck(s) ? -MATE + ply : 0;
  if (depth <= 0 || nodes > budget)
    return quiet ? quiesce(s, alpha, beta, rules, 4) : evaluate(s, s.turn, rules);
  let best = -Infinity;
  for (const m of ordered(s, moves)) {
    if (m.promo && m.promo !== 'q' && m.promo !== 'n') continue;
    const v = -negamax(applyMove(s, m), depth - 1, -beta, -alpha, rules, ply + 1, quiet);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

const DEPTH: Record<Level, number> = { easy: 1, normal: 2, hard: 3 };
const BUDGET: Record<Level, number> = { easy: 4_000, normal: 40_000, hard: 160_000 };

export function botMove(s: State, level: Level, rng: SeededRng, rules: Rules = NO_RULES): Move {
  const moves = legalMoves(s);
  if (level === 'easy' && rng.chance(0.3)) return rng.pick(moves);
  nodes = 0;
  budget = BUDGET[level];
  const quiet = level !== 'easy';
  let best = -Infinity;
  let pick: Move[] = [];
  for (const m of ordered(s, rng.shuffle(moves))) {
    if (m.promo && m.promo !== 'q' && m.promo !== 'n') continue;
    const v = -negamax(applyMove(s, m), DEPTH[level] - 1, -Infinity, -best + 1, rules, 1, quiet);
    if (v > best) {
      best = v;
      pick = [m];
    } else if (v === best) pick.push(m);
  }
  return pick.length ? rng.pick(pick) : rng.pick(moves);
}

export function buildResult(totals: Readonly<Record<string, number>>, draws: number): GameResult {
  return { ...resultFromScores({ ...totals }, { scoreUnit: 'points' }), stats: { draws } };
}
