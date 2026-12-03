import type { GameManifest, GameResult } from '@/core/game/contract';
import { combineStandings, type Standing } from '@/core/score';
import { defaultMode } from '@/core/session';
import type { SeededRng } from '@/core/services';
import type { TournamentPlayer, TournamentRecord } from '@/core/storage';

/**
 * Tournament / party night (Stage 5, docs/UX_SPECIFICATION.md §3): one roster plays a
 * fixed list of games; each game awards placement points (docs/GAME_CONTRACT.md §5).
 * Pure functions over TournamentRecord.
 */
export const TOURNAMENT_SIZES = [3, 5, 7] as const;
export const MIN_TOURNAMENT_PLAYERS = 2;

/** Real games every one of `playerCount` players can play together (no solo). */
export function tournamentGames(games: readonly GameManifest[], playerCount: number): GameManifest[] {
  if (playerCount < MIN_TOURNAMENT_PLAYERS) return [];
  return games.filter((g) => !g.dev && defaultMode(g, playerCount) !== null);
}

/**
 * Random line-up of `count` different games, spread across categories: categories take
 * turns so a 5-game night isn't four quizzes and a puzzle.
 */
export function pickLineup(
  games: readonly GameManifest[],
  playerCount: number,
  count: number,
  rng: SeededRng,
): string[] {
  const byCategory = new Map<string, GameManifest[]>();
  for (const g of rng.shuffle(tournamentGames(games, playerCount)))
    byCategory.set(g.category, [...(byCategory.get(g.category) ?? []), g]);
  const queues = rng.shuffle([...byCategory.values()]);
  const out: string[] = [];
  while (out.length < count && queues.some((q) => q.length)) {
    for (const q of queues) {
      const g = q.shift();
      if (g && out.length < count) out.push(g.id);
    }
  }
  return out;
}

export function createTournament(input: {
  id: string;
  players: TournamentPlayer[];
  gameIds: string[];
  now: number;
}): TournamentRecord {
  return {
    id: input.id,
    createdAt: input.now,
    finishedAt: null,
    players: input.players,
    matches: input.gameIds.map((gameId) => ({ gameId, rankings: null })),
  };
}

/** Index of the next game to play, or -1 when every game is played or skipped. */
export function nextMatch(t: TournamentRecord): number {
  return t.matches.findIndex((m) => m.rankings === null && !m.skipped);
}

function settle(t: TournamentRecord, now: number): TournamentRecord {
  return nextMatch(t) === -1 && t.finishedAt === null ? { ...t, finishedAt: now } : t;
}

/** Store a game's result. Only rankings of tournament players count. */
export function recordMatch(
  t: TournamentRecord,
  index: number,
  rankings: GameResult['rankings'],
  now: number,
): TournamentRecord {
  const ids = new Set(t.players.map((p) => p.id));
  const matches = t.matches.map((m, i) =>
    i === index ? { ...m, rankings: rankings.filter((r) => ids.has(r.playerId)), skipped: false } : m,
  );
  return settle({ ...t, matches }, now);
}

export function skipMatch(t: TournamentRecord, index: number, now: number): TournamentRecord {
  const matches = t.matches.map((m, i) => (i === index ? { ...m, skipped: true } : m));
  return settle({ ...t, matches }, now);
}

/** End early: unplayed games are skipped. */
export function endTournament(t: TournamentRecord, now: number): TournamentRecord {
  return {
    ...t,
    matches: t.matches.map((m) => (m.rankings === null ? { ...m, skipped: true } : m)),
    finishedAt: t.finishedAt ?? now,
  };
}

/** Overall table: placement points summed over played games; players with no points yet included. */
export function tournamentStandings(t: TournamentRecord): Standing[] {
  const played = t.matches.filter((m) => m.rankings?.length).map((m) => ({ rankings: m.rankings! }));
  const table = combineStandings(played);
  const missing = t.players.filter((p) => !table.some((s) => s.playerId === p.id));
  if (missing.length === 0) return table;
  const lastPlace = table.length + 1;
  return [
    ...table,
    ...missing.map((p) => ({ playerId: p.id, points: 0, wins: 0, placement: table.length ? lastPlace : 1 })),
  ];
}

/** Winners of a finished tournament (ties share the title); empty if nothing was played. */
export function champions(t: TournamentRecord): string[] {
  if (!t.matches.some((m) => m.rankings?.length)) return [];
  return tournamentStandings(t)
    .filter((s) => s.placement === 1)
    .map((s) => s.playerId);
}
