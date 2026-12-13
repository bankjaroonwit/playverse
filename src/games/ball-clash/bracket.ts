import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';
import { BALL_IDS, type BallId } from './balls';

/**
 * Who fights whom (pure, unit-tested).
 *
 * Everyone starts with {@link HEARTS} hearts. The game is played in turns: each
 * turn the players still in are paired up (one player plays the computer), each
 * pair picks a ball once and plays {@link ROUNDS_PER_TURN} rounds with it. Every
 * lost round costs a heart; at zero you are out, and the pair's turn ends there.
 * An odd player out gets a bye (never the same player twice in a row if
 * avoidable). The last player with hearts is the champion.
 *
 * Ranking: the order players ran out of hearts; the champion is first.
 */
export const CPU = 'cpu';
export const HEARTS = 3;
export const ROUNDS_PER_TURN = 3;

export interface Bracket {
  /** Two sides (the same pair every turn) or more (new pairs every turn). */
  kind: 'series' | 'knockout';
  /** Everyone with hearts left. */
  alive: string[];
  hearts: Record<string, number>;
  turn: number;
  /** Round of the current pair, 1 to {@link ROUNDS_PER_TURN}. */
  round: number;
  /** Pairs still to play this turn; the first is playing now. */
  queue: [string, string][];
  bye: string | null;
  lastBye: string | null;
  /** Rounds won, for the stats. */
  wins: Record<string, number>;
  /** How many players each one outlasted (set when they go out, or win). */
  outlasted: Record<string, number>;
  champion: string | null;
}

export function newBracket(rng: SeededRng, playerIds: readonly string[]): Bracket {
  const ids = playerIds.length === 1 ? [playerIds[0]!, CPU] : [...playerIds];
  return startTurn(rng, {
    kind: ids.length === 2 ? 'series' : 'knockout',
    // Solo: the player always takes side 0, the bottom half nearest their thumb.
    alive: playerIds.length === 1 ? ids : rng.shuffle(ids),
    hearts: Object.fromEntries(ids.map((id) => [id, HEARTS])),
    turn: 0,
    round: 1,
    queue: [],
    bye: null,
    lastBye: null,
    wins: Object.fromEntries(ids.map((id) => [id, 0])),
    outlasted: {},
    champion: null,
  });
}

function startTurn(rng: SeededRng, b: Bracket): Bracket {
  let order = b.kind === 'series' ? [...b.alive] : rng.shuffle(b.alive);
  let bye: string | null = null;
  if (order.length % 2 === 1) {
    const candidates = order.filter((id) => id !== b.lastBye);
    bye = rng.pick(candidates.length ? candidates : order);
    order = order.filter((id) => id !== bye);
  }
  const queue: [string, string][] = [];
  for (let i = 0; i < order.length; i += 2) queue.push([order[i]!, order[i + 1]!]);
  return { ...b, turn: b.turn + 1, round: 1, queue, bye, lastBye: bye ?? b.lastBye };
}

/** The pair playing now, or null when the game is over. */
export function nextMatch(b: Bracket): [string, string] | null {
  return b.champion ? null : (b.queue[0] ?? null);
}

/** Record one round. The loser drops a heart; the pair plays on until its rounds or a player's hearts run out. */
export function recordWin(rng: SeededRng, b: Bracket, winner: string, loser: string): Bracket {
  const wins = { ...b.wins, [winner]: (b.wins[winner] ?? 0) + 1 };
  const hearts = { ...b.hearts, [loser]: Math.max(0, (b.hearts[loser] ?? 0) - 1) };
  let next: Bracket = { ...b, wins, hearts };
  const out = hearts[loser] === 0;
  if (out) {
    const total = Object.keys(b.hearts).length;
    const alive = b.alive.filter((id) => id !== loser);
    next = { ...next, alive, outlasted: { ...b.outlasted, [loser]: total - alive.length - 1 } };
  }
  if (!out && b.round < ROUNDS_PER_TURN) return { ...next, round: b.round + 1 };
  // This pair is done for the turn.
  next = { ...next, queue: b.queue.slice(1), round: 1 };
  if (next.queue.length > 0) return next;
  if (next.alive.length === 1) {
    const champion = next.alive[0]!;
    return {
      ...next,
      champion,
      outlasted: { ...next.outlasted, [champion]: Object.keys(hearts).length - 1 },
    };
  }
  return startTurn(rng, next);
}

/** Final standings; the computer opponent is left out. */
export function bracketResult(b: Bracket, stats: Record<string, number>): GameResult {
  const scores = Object.fromEntries(
    Object.keys(b.hearts)
      .filter((id) => id !== CPU)
      .map((id) => [id, b.outlasted[id] ?? 0]),
  );
  return resultFromScores(scores, { scoreUnit: 'count', stats });
}

/** Three different balls to choose from (a fresh draw every turn, or a reroll). */
export function draftOptions(rng: SeededRng, avoid: readonly BallId[] = []): BallId[] {
  const pool = BALL_IDS.filter((id) => !avoid.includes(id));
  return rng.shuffle(pool.length >= 3 ? pool : BALL_IDS).slice(0, 3);
}
