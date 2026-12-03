import type { GameManifest } from '@/core/game/contract';
import { createRng, seedFromString } from '@/core/services';

/**
 * Daily Challenge (Stage 5): one solo game per local calendar day, the same seed,
 * settings and modifiers for everyone on that day. Pure: no storage, no clock reads
 * except through the arguments.
 */
export interface DailyChallenge {
  /** Local date, YYYY-MM-DD. */
  date: string;
  gameId: string;
  seed: number;
  settings: Record<string, string>;
  modifiers: string[];
}

/** Local calendar date as YYYY-MM-DD (a new challenge starts at local midnight). */
export function localDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Whole days since 1970-01-01 for a YYYY-MM-DD key (calendar arithmetic, no time zones). */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Games that can be a Daily Challenge: real games with a solo mode. */
export function dailyPool(games: readonly GameManifest[]): GameManifest[] {
  return games.filter((g) => !g.dev && g.modes.solo).sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * The challenge for a date. Games rotate through a fixed shuffled order so the same game
 * never comes back until every other solo game has had its day.
 *
 * `lockedGameId`: the game already played today (from today's saved results). Adding new
 * games to the library reshuffles the rotation, so once a day has scores its game stays put.
 */
export function dailyChallenge(
  games: readonly GameManifest[],
  date: string,
  lockedGameId?: string,
): DailyChallenge | null {
  const pool = dailyPool(games);
  if (pool.length === 0) return null;
  const day = dayNumber(date);
  const cycle = Math.floor(day / pool.length);
  const order = createRng(seedFromString(`daily-order:${cycle}`)).shuffle(pool);
  const game =
    pool.find((g) => g.id === lockedGameId) ?? order[((day % pool.length) + pool.length) % pool.length]!;
  const rng = createRng(seedFromString(`daily:${date}`));
  const settings = Object.fromEntries(
    (game.settings ?? []).map((s) => [s.id, rng.pick(s.options).value] as const),
  );
  // One surprise modifier on most days (if the game has any).
  const mods = game.modifiers ?? [];
  const modifiers = mods.length && rng.chance(0.7) ? [rng.pick(mods).id] : [];
  return { date, gameId: game.id, seed: rng.int(1, 2 ** 31 - 1), settings, modifiers };
}

/** Consecutive days played ending today (or yesterday, if today isn't played yet). */
export function dailyStreak(playedDates: readonly string[], today: string): number {
  const days = new Set(playedDates.map(dayNumber));
  let day = dayNumber(today);
  if (!days.has(day)) day -= 1;
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day -= 1;
  }
  return streak;
}

/** Longest run of consecutive days in a set of dates. */
export function longestStreak(playedDates: readonly string[]): number {
  const days = [...new Set(playedDates.map(dayNumber))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && d === days[i - 1]! + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}
