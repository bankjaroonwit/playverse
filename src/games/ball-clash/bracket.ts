import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';
import { BALL_IDS, type BallId } from './balls';

/**
 * Who fights whom (pure, unit-tested).
 *
 * - One player: against the computer, best of 3.
 * - Two players: best of 3.
 * - Three or more: single-elimination knockout, one fight per pairing. An odd
 *   player out gets a bye (never the same player twice in a row if avoidable).
 *
 * Ranking: how many rounds you survived (byes count), so everyone knocked out in
 * the same round shares a place; the champion is first.
 */
export const CPU = 'cpu';

export interface Bracket {
  kind: 'series' | 'knockout';
  /** Series: the two sides. Knockout: everyone still in. */
  alive: string[];
  round: number;
  /** Fights left in this knockout round. */
  queue: [string, string][];
  winners: string[];
  bye: string | null;
  lastBye: string | null;
  wins: Record<string, number>;
  survived: Record<string, number>;
  champion: string | null;
}

export const SERIES_TO = 2;

export function newBracket(rng: SeededRng, playerIds: readonly string[]): Bracket {
  const ids = playerIds.length === 1 ? [playerIds[0]!, CPU] : [...playerIds];
  const base: Bracket = {
    kind: ids.length === 2 ? 'series' : 'knockout',
    alive: rng.shuffle(ids),
    round: 1,
    queue: [],
    winners: [],
    bye: null,
    lastBye: null,
    wins: Object.fromEntries(ids.map((id) => [id, 0])),
    survived: Object.fromEntries(ids.map((id) => [id, 0])),
    champion: null,
  };
  return base.kind === 'knockout' ? startRound(rng, base) : base;
}

function startRound(rng: SeededRng, b: Bracket): Bracket {
  let order = rng.shuffle(b.alive);
  let bye: string | null = null;
  if (order.length % 2 === 1) {
    const candidates = order.filter((id) => id !== b.lastBye);
    bye = rng.pick(candidates.length ? candidates : order);
    order = order.filter((id) => id !== bye);
  }
  const queue: [string, string][] = [];
  for (let i = 0; i < order.length; i += 2) queue.push([order[i]!, order[i + 1]!]);
  return { ...b, queue, winners: [], bye, lastBye: bye ?? b.lastBye };
}

/** The next fight, or null when the bracket is finished. */
export function nextMatch(b: Bracket): [string, string] | null {
  if (b.champion) return null;
  if (b.kind === 'series') return [b.alive[0]!, b.alive[1]!];
  return b.queue[0] ?? null;
}

export function recordWin(rng: SeededRng, b: Bracket, winner: string, loser: string): Bracket {
  const wins = { ...b.wins, [winner]: (b.wins[winner] ?? 0) + 1 };
  if (b.kind === 'series') {
    const done = wins[winner]! >= SERIES_TO;
    return {
      ...b,
      wins,
      round: b.round + 1,
      champion: done ? winner : null,
      survived: done ? { ...b.survived, [winner]: 2, [loser]: 1 } : b.survived,
    };
  }
  const queue = b.queue.slice(1);
  const winners = [...b.winners, winner];
  const survived = { ...b.survived, [loser]: b.round - 1 };
  let next: Bracket = { ...b, wins, queue, winners, survived };
  if (queue.length > 0) return next;
  // Round over.
  const alive = [...winners, ...(b.bye ? [b.bye] : [])];
  if (alive.length === 1) {
    return { ...next, alive, champion: alive[0]!, survived: { ...survived, [alive[0]!]: b.round } };
  }
  next = { ...next, alive, round: b.round + 1 };
  return startRound(rng, next);
}

/** Final standings; the computer opponent is left out. */
export function bracketResult(b: Bracket, stats: Record<string, number>): GameResult {
  const scores = Object.fromEntries(Object.entries(b.survived).filter(([id]) => id !== CPU));
  if (b.kind === 'series') for (const id of Object.keys(scores)) scores[id] = b.wins[id] ?? 0;
  return resultFromScores(scores, { scoreUnit: 'count', stats });
}

/** Three different balls to choose from (a fresh draw every fight). */
export function draftOptions(rng: SeededRng, avoid: readonly BallId[] = []): BallId[] {
  const pool = BALL_IDS.filter((id) => !avoid.includes(id));
  return rng.shuffle(pool.length >= 3 ? pool : BALL_IDS).slice(0, 3);
}
