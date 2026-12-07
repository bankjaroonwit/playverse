import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';
import { pickFresh } from '@/games/_shared/recent';
import type { Category, Statement } from './content';

/** True or Fake? rules (pure, unit-tested). See README.md. */
export const BASE_POINTS = 100;
export const SPEED_BONUS = 50;
/** A "sure" answer doubles a right answer and costs this much when wrong. */
export const SURE_PENALTY = 100;
export const RECENT_CAP = 120;

export type Pick = Category | 'mix';

/**
 * Statements for one game: fresh ones first (not seen in recent games), from one
 * category or all of them. Never all true or all fake when the bank allows a mix.
 */
export function pickStatements(
  rng: SeededRng,
  bank: readonly Statement[],
  count: number,
  pick: Pick,
  recent: readonly string[] = [],
): Statement[] {
  const pool = pick === 'mix' ? bank : bank.filter((s) => s.category === pick);
  const chosen = pickFresh(rng, pool, count, recent);
  if (chosen.length < 2 || chosen.some((s) => s.truth) !== chosen.every((s) => s.truth)) return chosen;
  // All one kind: swap the last one for the freshest statement of the other kind.
  const other = pickFresh(
    rng,
    pool.filter((s) => s.truth !== chosen[0]!.truth),
    1,
    recent,
  );
  return other.length ? [...chosen.slice(0, -1), other[0]!] : chosen;
}

export interface AnswerInput {
  correct: boolean;
  sure: boolean;
  elapsedMs: number;
  limitMs: number;
}

/** Right: 100 + up to 50 for speed, doubled when "sure". Wrong: 0, or −100 when "sure". */
export function scoreAnswer({ correct, sure, elapsedMs, limitMs }: AnswerInput): number {
  if (!correct) return sure ? -SURE_PENALTY : 0;
  const remaining = Math.min(1, Math.max(0, 1 - elapsedMs / limitMs));
  const points = BASE_POINTS + Math.round(SPEED_BONUS * remaining);
  return sure ? points * 2 : points;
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
