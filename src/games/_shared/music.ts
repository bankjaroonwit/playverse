import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';
import type { Song } from './songs';

/**
 * Shared rules of the music games (Song Snap, Lyric Guess). Pure, unit-tested.
 * Song Snap: the phone plays a clip, everyone races to shout the title and whoever got
 * it is tapped for points. Lyric Guess: a DJ says the lyrics, the others guess.
 */

/** DJ seat for every round: everyone is DJ `perPlayer` times, taking turns. */
export function djSchedule(players: number, perPlayer: number): number[] {
  return Array.from({ length: players * perPlayer }, (_, i) => i % players);
}

/** Songs for the whole game, never repeating (until the pool runs out). */
export function pickSongs(rng: SeededRng, pool: readonly Song[], count: number): Song[] {
  const out: Song[] = [];
  while (out.length < count && pool.length) out.push(...rng.shuffle(pool));
  return out.slice(0, count);
}

/** Next unused song after one was skipped or blocked. */
export function replacementSong(
  rng: SeededRng,
  pool: readonly Song[],
  used: ReadonlySet<number>,
): Song | null {
  const fresh = pool.filter((s) => !used.has(s.itunes));
  return fresh.length ? rng.pick(fresh) : null;
}

/** Song Snap: clip lengths per stage, and points for a correct guess at each stage. */
export const CLIP_STAGES = [2, 5, 10] as const;
export const STAGE_POINTS = [3, 2, 1] as const;

/** Lyric Guess: faster guesses score more (≤10 s: 3, ≤20 s: 2, later: 1). */
export function lyricPoints(elapsedMs: number): number {
  if (elapsedMs <= 10_000) return 3;
  if (elapsedMs <= 20_000) return 2;
  return 1;
}

export function addPoints(
  totals: Readonly<Record<string, number>>,
  awards: Readonly<Record<string, number>>,
): Record<string, number> {
  const next = { ...totals };
  for (const [id, v] of Object.entries(awards)) next[id] = (next[id] ?? 0) + v;
  return next;
}

export function musicResult(totals: Readonly<Record<string, number>>, songs: number): GameResult {
  return resultFromScores(totals, { scoreUnit: 'points', stats: { songs } });
}

/** Apple previews are 30 s long: start somewhere in the first 15 s so even the 10 s clip fits. */
export function clipOffset(rng: SeededRng): number {
  return Math.round(rng.next() * 15 * 10) / 10;
}

/** Solo mode: the answer plus three other songs from the pool, shuffled. */
export function soloChoices(rng: SeededRng, pool: readonly Song[], answer: Song, count = 4): Song[] {
  const others = rng.shuffle(pool.filter((s) => s.itunes !== answer.itunes)).slice(0, count - 1);
  return rng.shuffle([answer, ...others]);
}
