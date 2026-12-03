import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';

/**
 * Ohana Cards rules (pure, unit-tested). See README.md.
 * The phone lies in the middle of the circle; players take turns drawing a card and
 * the card says who gets hit. The app deals, explains each card, runs the mini-games
 * on 9, and counts hits. Fewest hits wins.
 */
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];
export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export type Suit = (typeof SUITS)[number];

export interface Card {
  rank: Rank;
  suit: Suit;
}

/** A = 1 … K = 13. */
export function rankValue(rank: Rank): number {
  return RANKS.indexOf(rank) + 1;
}

export function isRed(card: Card): boolean {
  return card.suit === '♥' || card.suit === '♦';
}

/** Full 52-card deck shuffled; `size` < 52 keeps a random part of it (short games). */
export function buildDeck(rng: SeededRng, size = 52): Card[] {
  const all = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
  return rng.shuffle(all).slice(0, Math.max(1, Math.min(52, size)));
}

/**
 * Seats follow the player order clockwise. Facing the middle, the next player
 * clockwise sits on your left and the previous one on your right.
 */
export const leftOf = (seat: number, n: number) => (seat + 1) % n;
export const rightOf = (seat: number, n: number) => (seat - 1 + n) % n;

/** What a drawn card asks the app to do. */
export type CardAction =
  | { kind: 'self' } // A
  | { kind: 'pick'; count: 1 | 2 } // 2, 3: drawer + friends they pick
  | { kind: 'left' } // 4
  | { kind: 'everyone' } // 5
  | { kind: 'right' } // 6
  | { kind: 'count' } // 7: counting game, group reports who slipped
  | { kind: 'relax' } // 8
  | { kind: 'mini' } // 9: system mini-game
  | { kind: 'powder' } // 10: drawer gets powdered
  | { kind: 'jack' } // J: last to copy the face touch
  | { kind: 'queen' } // Q: becomes the queen nobody may answer
  | { kind: 'king' }; // K: do the king rule, then set a new one

export function cardAction(rank: Rank): CardAction {
  switch (rank) {
    case 'A':
      return { kind: 'self' };
    case '2':
      return { kind: 'pick', count: 1 };
    case '3':
      return { kind: 'pick', count: 2 };
    case '4':
      return { kind: 'left' };
    case '5':
      return { kind: 'everyone' };
    case '6':
      return { kind: 'right' };
    case '7':
      return { kind: 'count' };
    case '8':
      return { kind: 'relax' };
    case '9':
      return { kind: 'mini' };
    case '10':
      return { kind: 'powder' };
    case 'J':
      return { kind: 'jack' };
    case 'Q':
      return { kind: 'queen' };
    case 'K':
      return { kind: 'king' };
  }
}

/** Seats hit straight away by a card that needs no judging (null = needs a decision). */
export function autoHits(action: CardAction, drawer: number, n: number): number[] | null {
  switch (action.kind) {
    case 'self':
    case 'powder':
      return [drawer];
    case 'left':
      return [leftOf(drawer, n)];
    case 'right':
      return [rightOf(drawer, n)];
    case 'everyone':
      return Array.from({ length: n }, (_, i) => i);
    case 'relax':
    case 'queen':
      return [];
    default:
      return null;
  }
}

/** Card 7: you may not say a number ending in `digit` or divisible by it. */
export function isForbidden(n: number, digit: number): boolean {
  return n % 10 === digit || n % digit === 0;
}

/** The correct call for each number of the count: say it, or skip it. */
export function countSequence(digit: number, upTo: number): { n: number; skip: boolean }[] {
  return Array.from({ length: upTo }, (_, i) => ({ n: i + 1, skip: isForbidden(i + 1, digit) }));
}

export function addHits(
  totals: Readonly<Record<string, number>>,
  ids: readonly string[],
): Record<string, number> {
  const next = { ...totals };
  for (const id of ids) next[id] = (next[id] ?? 0) + 1;
  return next;
}

/** Fewest hits wins. */
export function buildResult(hits: Readonly<Record<string, number>>, cardsDrawn: number): GameResult {
  return resultFromScores(hits, { scoreUnit: 'count', lowerIsBetter: true, stats: { cardsDrawn } });
}

/* ───────────────────────── Mini-games for card 9 ───────────────────────── */

export const MINI_GAMES = ['bomb', 'spin', 'colors', 'hilo', 'slap'] as const;
export type MiniGame = (typeof MINI_GAMES)[number];

/** Random mini-game, never the same one twice in a row. */
export function pickMini(
  rng: SeededRng,
  last: MiniGame | null,
  pool: readonly MiniGame[] = MINI_GAMES,
): MiniGame {
  const choices = pool.filter((m) => m !== last);
  return rng.pick(choices.length ? choices : pool);
}

/** Bomb number: a secret 1–100, the range closes in after every safe guess. */
export interface BombState {
  low: number;
  high: number;
  secret: number;
}

export function newBomb(rng: SeededRng): BombState {
  return { low: 1, high: 100, secret: rng.int(1, 100) };
}

export function guessBomb(state: BombState, guess: number): { boom: boolean; state: BombState } {
  if (guess === state.secret) return { boom: true, state };
  return {
    boom: false,
    state: guess < state.secret ? { ...state, low: guess + 1 } : { ...state, high: guess - 1 },
  };
}

/** Colour trap: a colour word painted in another colour; tap the INK colour. */
export const COLORS = [
  { id: 'red', hex: '#e5383b', th: 'แดง', en: 'RED' },
  { id: 'blue', hex: '#3a86ff', th: 'น้ำเงิน', en: 'BLUE' },
  { id: 'green', hex: '#2ec27e', th: 'เขียว', en: 'GREEN' },
  { id: 'yellow', hex: '#f4b400', th: 'เหลือง', en: 'YELLOW' },
] as const;
export type ColorId = (typeof COLORS)[number]['id'];

export interface ColorTrap {
  word: ColorId;
  ink: ColorId;
}

export function makeColorTrap(rng: SeededRng): ColorTrap {
  const word = rng.pick(COLORS).id;
  const ink = rng.pick(COLORS.filter((c) => c.id !== word)).id;
  return { word, ink };
}

/** Each turn of the colour trap gets less time (ms). */
export function colorTimeLimit(turn: number, fast = false): number {
  return Math.max(fast ? 700 : 900, (fast ? 1800 : 2400) - turn * 120);
}

/** Higher or lower: a tie is safe. */
export function hiloCorrect(current: Card, next: Card, guess: 'higher' | 'lower'): boolean {
  const a = rankValue(current.rank);
  const b = rankValue(next.rank);
  if (a === b) return true;
  return guess === 'higher' ? b > a : b < a;
}

/** Slap: everybody taps their own button on GO. Early tappers are hit; otherwise the slowest. */
export function slapLosers(seats: number, taps: ReadonlyMap<number, number>, goAt: number): number[] {
  const early = [...taps].filter(([, at]) => at < goAt).map(([s]) => s);
  if (early.length) return early;
  const missing = Array.from({ length: seats }, (_, i) => i).filter((s) => !taps.has(s));
  if (missing.length) return missing;
  const slowest = Math.max(...taps.values());
  return [...taps].filter(([, at]) => at === slowest).map(([s]) => s);
}
