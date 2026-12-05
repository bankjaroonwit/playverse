import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/** Forehead Guess rules (pure, unit-tested). See README.md. */

export interface Card {
  id: string;
  category: string;
  word: string;
}

/** How far (degrees) the phone must tip from upright to count, and how close to come back. */
export const TRIGGER_DEG = 45;
export const RESET_DEG = 25;
/** Skips allowed per turn with the "few skips" modifier. */
export const SKIP_LIMIT = 3;

export type TiltZone = 'down' | 'up' | 'upright' | 'between';

/**
 * Where the phone is pointing, from DeviceOrientationEvent.beta. Held upright on the
 * forehead (portrait, screen facing the room) beta is about 90. Nodding forward turns
 * the screen to the floor (towards 180, which wraps to -180); tipping the head back
 * turns it to the ceiling (towards 0).
 */
export function tiltZone(beta: number): TiltZone {
  const b = beta < -90 ? beta + 360 : beta;
  if (b >= 90 + TRIGGER_DEG) return 'down';
  if (b <= 90 - TRIGGER_DEG) return 'up';
  if (Math.abs(b - 90) <= RESET_DEG) return 'upright';
  return 'between';
}

/**
 * One sensor reading. A tip only counts when the phone was upright since the last one
 * (armed), so holding it tipped doesn't fire again and again.
 */
export function readTilt(
  armed: boolean,
  beta: number | null,
): { armed: boolean; action: 'correct' | 'skip' | null } {
  if (beta === null || !Number.isFinite(beta)) return { armed, action: null };
  const zone = tiltZone(beta);
  if (zone === 'upright') return { armed: true, action: null };
  if (armed && zone === 'down') return { armed: false, action: 'correct' };
  if (armed && zone === 'up') return { armed: false, action: 'skip' };
  return { armed, action: null };
}

/** Drop words already listed (the same word can sit in two packs); the first one stays. */
export function uniqueWords(cards: readonly Card[]): Card[] {
  const seen = new Set<string>();
  return cards.filter((c) => {
    const key = c.word.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Category names in first-seen order. */
export function categories(bank: readonly Card[]): string[] {
  return [...new Set(bank.map((c) => c.category))];
}

/**
 * The cards for one turn: words not seen recently first (shuffled), then the rest, so a
 * turn never runs dry. `category` null means every category.
 */
export function makeDeck(
  rng: SeededRng,
  bank: readonly Card[],
  category: string | null,
  recent: ReadonlySet<string>,
): Card[] {
  const pool = category ? bank.filter((c) => c.category === category) : [...bank];
  const fresh = pool.filter((c) => !recent.has(c.id));
  const stale = pool.filter((c) => recent.has(c.id));
  return [...rng.shuffle(fresh), ...rng.shuffle(stale)];
}

/** English packs are stored in capitals for Unscramble: show them as "Ice cream". */
export function displayWord(word: string): string {
  if (word !== word.toUpperCase() || word === word.toLowerCase()) return word;
  return word.charAt(0) + word.slice(1).toLowerCase();
}

/** Font size that keeps long words on screen. */
export function wordSize(word: string): number {
  const n = [...word].length;
  if (n <= 6) return 72;
  if (n <= 10) return 56;
  if (n <= 14) return 44;
  return 34;
}

/** Total turns: everyone guesses `rounds` times. */
export function totalTurns(players: number, rounds: number): number {
  return players * rounds;
}

export function buildResult(totals: Readonly<Record<string, number>>, correct: number): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats: { wordsGuessed: correct } };
}
