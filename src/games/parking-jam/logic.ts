import type { SeededRng } from '@/core/services';
import { BANK, type BankEntry, type Tier } from './bank';

export type { Tier };
/** The lot is 6×6; the taxi (car A) drives out to the right along this row. */
export const SIZE = 6;
export const EXIT_ROW = 2;
export const TAXI = 0;
/** Column of the taxi's tail when it is at the gate. */
const GATE = SIZE - 2;

export interface Car {
  horiz: boolean;
  /** Row of a horizontal car, column of a vertical one. */
  line: number;
  len: number;
}
export interface Puzzle {
  cars: readonly Car[];
  /** Where each car starts along its line. */
  start: readonly number[];
  /** Fewest moves that free the taxi (a move is one slide of one car, however far). */
  best: number;
}
export type Pos = readonly number[];
export interface Move {
  car: number;
  to: number;
}

/** Read a 36-letter picture of the lot: '.' is free, A is the taxi. */
export function parseLot(map: string): { cars: Car[]; start: number[] } {
  const cars: Car[] = [];
  const start: number[] = [];
  const names = [...new Set(map.replace(/\./g, ''))].sort();
  for (const name of names) {
    const cells = [...map].flatMap((c, i) => (c === name ? [i] : []));
    const a = cells[0]!;
    const horiz = cells[1] === a + 1;
    const row = Math.floor(a / SIZE);
    const col = a % SIZE;
    cars.push({ horiz, line: horiz ? row : col, len: cells.length });
    start.push(horiz ? col : row);
  }
  return { cars, start };
}

function occupied(cars: readonly Car[], pos: Pos): Uint8Array {
  const g = new Uint8Array(SIZE * SIZE);
  cars.forEach((c, k) => {
    for (let j = 0; j < c.len; j++)
      g[c.horiz ? c.line * SIZE + pos[k]! + j : (pos[k]! + j) * SIZE + c.line] = 1;
  });
  return g;
}

/** The lowest and highest place a car can slide to without passing through another. */
export function reach(
  cars: readonly Car[],
  pos: Pos,
  k: number,
  grid = occupied(cars, pos),
): [number, number] {
  const c = cars[k]!;
  const free = (p: number) => p >= 0 && p < SIZE && !grid[c.horiz ? c.line * SIZE + p : p * SIZE + c.line];
  let lo = pos[k]!;
  let hi = lo;
  while (free(lo - 1)) lo--;
  while (free(hi + c.len)) hi++;
  return [lo, hi];
}

/** Every move from here. On ice a car only stops when something stops it. */
export function movesFrom(cars: readonly Car[], pos: Pos, ice: boolean): Move[] {
  const grid = occupied(cars, pos);
  const out: Move[] = [];
  for (let car = 0; car < cars.length; car++) {
    const [lo, hi] = reach(cars, pos, car, grid);
    for (let to = lo; to <= hi; to++)
      if (to !== pos[car] && (!ice || to === lo || to === hi)) out.push({ car, to });
  }
  return out;
}

export const isOut = (pos: Pos) => pos[TAXI] === GATE;
/** Positions are 0–4, so a lot packs into one safe integer. */
const keyOf = (pos: Pos) => pos.reduce((k, p) => k * 5 + p, 0);

/** A shortest way out from any position, or null when there is none (possible on ice). */
export function solve(cars: readonly Car[], from: Pos, ice: boolean): Move[] | null {
  if (isOut(from)) return [];
  const seen = new Set([keyOf(from)]);
  const nodes: { pos: Pos; prev: number; move: Move | null }[] = [{ pos: from, prev: -1, move: null }];
  for (let i = 0; i < nodes.length; i++) {
    const { pos } = nodes[i]!;
    for (const move of movesFrom(cars, pos, ice)) {
      const next = pos.map((p, k) => (k === move.car ? move.to : p));
      const key = keyOf(next);
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ pos: next, prev: i, move });
      if (!isOut(next)) continue;
      const path: Move[] = [];
      for (let j = nodes.length - 1; j > 0; j = nodes[j]!.prev) path.push(nodes[j]!.move!);
      return path.reverse();
    }
  }
  return null;
}

/** `count` different lots of a difficulty, the easiest first. */
export function pickLots(rng: SeededRng, tier: Tier, count: number, ice: boolean): Puzzle[] {
  const best = (e: BankEntry) => (ice ? e[2] : e[1]);
  return rng
    .shuffle(BANK[tier].filter((e) => best(e) > 0))
    .slice(0, count)
    .sort((a, b) => best(a) - best(b))
    .map((e) => ({ ...parseLot(e[0]), best: best(e) }));
}

export const HINT_COST = 50;
export const TICKET_COST = 30;
export const TOW_COST = 30;
export const PERFECT_PTS = 50;

/** 3 stars within a fifth of the best, 2 within 1.7 times, else 1. */
export function starsFor(moves: number, best: number): number {
  return moves <= best + Math.floor(best / 5) ? 3 : moves <= Math.ceil(best * 1.7) ? 2 : 1;
}

/** With "low fuel": moves in the tank before the lot is towed back to the start. */
export const tankFor = (best: number) => Math.ceil(best * 1.5) + 2;

export function pointsFor(moves: number, best: number, bonus: number, lost: number): number {
  return Math.max(10, starsFor(moves, best) * 100 + (moves <= best ? PERFECT_PTS : 0) + bonus - lost);
}

export type TroubleKind = 'cat' | 'guard';
export interface Trouble {
  at: number;
  kind: TroubleKind;
  /** Which car the cat picks (modulo the number of cars). */
  pick: number;
}
export const WARN_MS = 1500;
export const GUARD_MS = 2600;
export const CAT_MS = 9000;
export const CAT_TAPS = 3;

/** When the cat and the guard turn up: the same for every player. */
export function makeTroubles(rng: SeededRng, limitMs: number, cat: boolean, guard: boolean): Trouble[] {
  const out: Trouble[] = [];
  const plan = (kind: TroubleKind, lo: number, hi: number) => {
    for (let at = rng.int(7000, 11_000); at < limitMs; at += rng.int(lo, hi))
      out.push({ at, kind, pick: rng.int(0, 999) });
  };
  if (cat) plan('cat', 13_000, 19_000);
  if (guard) plan('guard', 11_000, 16_000);
  return out.sort((a, b) => a.at - b.at);
}
