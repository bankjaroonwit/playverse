import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';
import { pickFresh } from '@/games/_shared/recent';
import type { Question } from './content/questions';

/** Quiz Mayhem rules (pure, unit-tested). See README.md. */
export const BASE_POINTS = 100;
export const SPEED_BONUS = 50;
export const BLACKOUT_MS = 3000;

/** Questions asked in recent games are remembered so they don't come back soon. */
export const RECENT_CAP = 150;

/**
 * The questions a game draws from, by the "category" and "level" settings
 * ('all' / 'mix' mean no filter). If the chosen level has fewer questions in that
 * category than the game needs, the rest of the category tops it up so a game is
 * never cut short.
 */
export function filterBank(
  bank: readonly Question[],
  category: string,
  level: string,
  count: number,
): Question[] {
  const inCategory = category === 'all' ? [...bank] : bank.filter((q) => q.category === category);
  if (level !== 'easy' && level !== 'deep') return inCategory;
  const atLevel = inCategory.filter((q) => q.level === level);
  if (atLevel.length >= count) return atLevel;
  return [...atLevel, ...inCategory.filter((q) => q.level !== level)];
}

export function pickQuestions(
  rng: SeededRng,
  bank: readonly Question[],
  count: number,
  recent: readonly string[] = [],
): Question[] {
  return pickFresh(rng, bank, count, recent);
}

/**
 * Display order of the four choices for each player. Choices are always shuffled
 * (the bank lists the answer first); with the "shuffle" modifier every player gets
 * their own order so neighbours can't copy on a shared screen.
 */
export function choiceOrders(
  rng: SeededRng,
  playerIds: readonly string[],
  perPlayer: boolean,
): Record<string, number[]> {
  const shared = rng.shuffle([0, 1, 2, 3]);
  return Object.fromEntries(playerIds.map((id) => [id, perPlayer ? rng.shuffle([0, 1, 2, 3]) : shared]));
}

export interface AnswerInput {
  correct: boolean;
  elapsedMs: number;
  limitMs: number;
  double: boolean;
}

/** Correct answers earn 100 plus up to 50 for speed; the "double" final doubles it. */
export function scoreAnswer({ correct, elapsedMs, limitMs, double }: AnswerInput): number {
  if (!correct) return 0;
  const remaining = Math.min(1, Math.max(0, 1 - elapsedMs / limitMs));
  const points = BASE_POINTS + Math.round(SPEED_BONUS * remaining);
  return double ? points * 2 : points;
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  correctCounts: Readonly<Record<string, number>>,
): GameResult {
  return {
    ...resultFromScores(totals, { scoreUnit: 'points' }),
    stats: { bestCorrect: Math.max(0, ...Object.values(correctCounts)) },
  };
}
