import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';
import type { Word } from './content/words';

/** Draw & Guess rules (pure, unit-tested). See README.md. */
export const HARD_MULTIPLIER = 1.5;

/** One easy and one hard word the drawer hasn't seen this game (falls back to reuse if the pack runs out). */
export function wordChoices(rng: SeededRng, bank: readonly Word[], used: ReadonlySet<string>): [Word, Word] {
  const pick = (level: 1 | 2): Word => {
    const fresh = bank.filter((w) => w.level === level && !used.has(w.id));
    const pool = fresh.length ? fresh : bank.filter((w) => w.level === level);
    return rng.pick(pool);
  };
  return [pick(1), pick(2)];
}

/**
 * Points for a correct guess: the guesser gets 100 + up to 100 for speed, the drawer
 * 50 + up to 50. Hard words are worth 1.5×.
 */
export function guessPoints(
  remainingMs: number,
  limitMs: number,
  hard: boolean,
): { guesser: number; drawer: number } {
  const k = Math.min(1, Math.max(0, remainingMs / limitMs));
  const m = hard ? HARD_MULTIPLIER : 1;
  return { guesser: Math.round((100 + 100 * k) * m), drawer: Math.round((50 + 50 * k) * m) };
}

/** Total turns: every player draws `rounds` times. */
export function totalTurns(players: number, rounds: number): number {
  return players * rounds;
}

export function buildResult(totals: Readonly<Record<string, number>>, guessed: number): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats: { wordsGuessed: guessed } };
}

/** Opacity of a stroke under the "fading ink" modifier. */
export function fadeAlpha(ageMs: number, fadeMs: number): number {
  if (ageMs <= fadeMs * 0.5) return 1;
  return Math.max(0, 1 - (ageMs - fadeMs * 0.5) / (fadeMs * 0.5));
}
