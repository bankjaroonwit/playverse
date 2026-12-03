import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Bluff It rules (pure, unit-tested). See README.md and D-010.
 * The teller secretly draws TRUTH or LIE, tells a story out loud, everyone else
 * votes in secret. Right votes score for the voter; fooled voters score for the teller.
 */
export type Secret = 'truth' | 'lie';

export const VOTE_POINTS = 100;
export const SURE_POINTS = 200;
export const SURE_PENALTY = -50;
export const FOOL_POINTS = 100;

export function drawSecret(rng: SeededRng, liarHeavy: boolean): Secret {
  return rng.chance(liarHeavy ? 0.7 : 0.5) ? 'lie' : 'truth';
}

export interface Vote {
  guess: Secret;
  sure: boolean;
}

/**
 * Points for one telling. A voter scores 100 for a right guess (200 if they bet "sure",
 * but lose 50 for a wrong sure bet). The teller scores 100 per voter fooled.
 */
export function scoreTelling(
  tellerId: string,
  secret: Secret,
  votes: Readonly<Record<string, Vote>>,
): Record<string, number> {
  const out: Record<string, number> = { [tellerId]: 0 };
  for (const [id, v] of Object.entries(votes)) {
    const right = v.guess === secret;
    out[id] = right ? (v.sure ? SURE_POINTS : VOTE_POINTS) : v.sure ? SURE_PENALTY : 0;
    if (!right) out[tellerId]! += FOOL_POINTS;
  }
  return out;
}

/** Every player tells once per round, in seat order. */
export function totalTellings(players: number, rounds: number): number {
  return players * rounds;
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  fooled: Readonly<Record<string, number>>,
): GameResult {
  return {
    ...resultFromScores(totals, { scoreUnit: 'points' }),
    stats: { fooled: Math.max(0, ...Object.values(fooled)) },
  };
}
