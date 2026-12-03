import type { GameResult } from '@/core/game/contract';
import { getDb } from './db';
import {
  HIGH_SCORE_LIMIT,
  type DailyEntry,
  type DailyRecord,
  type TournamentRecord,
  type HighScoreEntry,
  type HighScoreTable,
  type HistoryEntry,
  type Profile,
} from './schema';

export const profilesRepo = {
  async list(): Promise<Profile[]> {
    const all = await (await getDb()).getAll('profiles');
    return all.sort((a, b) => a.createdAt - b.createdAt);
  },
  async put(profile: Profile): Promise<void> {
    await (await getDb()).put('profiles', profile);
  },
  async remove(id: string): Promise<void> {
    await (await getDb()).delete('profiles', id);
  },
};

export const historyRepo = {
  async add(entry: HistoryEntry): Promise<void> {
    await (await getDb()).put('history', entry);
  },
  /** Newest first. */
  async recent(limit = 20): Promise<HistoryEntry[]> {
    const db = await getDb();
    const out: HistoryEntry[] = [];
    let cursor = await db.transaction('history').store.index('byPlayedAt').openCursor(null, 'prev');
    while (cursor && out.length < limit) {
      out.push(cursor.value);
      cursor = await cursor.continue();
    }
    return out;
  },
  async all(): Promise<HistoryEntry[]> {
    return (await getDb()).getAll('history');
  },
};

/** Insert into a best-first high score table; returns the 0-based rank, or -1 if it didn't place. */
export function insertHighScore(table: HighScoreTable, entry: HighScoreEntry): number {
  const better = (a: number, b: number) => (table.lowerIsBetter ? a < b : a > b);
  let index = table.entries.findIndex((e) => better(entry.score, e.score));
  if (index === -1) index = table.entries.length;
  if (index >= HIGH_SCORE_LIMIT) return -1;
  table.entries.splice(index, 0, entry);
  table.entries.length = Math.min(table.entries.length, HIGH_SCORE_LIMIT);
  return index;
}

export const highScoresRepo = {
  async get(gameId: string): Promise<HighScoreTable | undefined> {
    return (await getDb()).get('highScores', gameId);
  },
  /**
   * Record every player's score from a result. Guests are included (by name) so a party
   * still sees its best scores. Returns the best rank reached (-1 if none).
   */
  async record(
    gameId: string,
    result: GameResult,
    players: { id: string; profileId: string | null; name: string }[],
    mode: HistoryEntry['mode'],
    at = Date.now(),
  ): Promise<number> {
    const db = await getDb();
    const tx = db.transaction('highScores', 'readwrite');
    const table: HighScoreTable = (await tx.store.get(gameId)) ?? {
      gameId,
      lowerIsBetter: !!result.lowerIsBetter,
      entries: [],
    };
    table.scoreUnit = result.scoreUnit;
    let best = -1;
    for (const r of result.rankings) {
      const p = players.find((x) => x.id === r.playerId);
      if (!p || !Number.isFinite(r.rawScore)) continue;
      const rank = insertHighScore(table, {
        profileId: p.profileId,
        name: p.name,
        score: r.rawScore,
        mode,
        at,
      });
      if (rank !== -1 && (best === -1 || rank < best)) best = rank;
    }
    await tx.store.put(table);
    await tx.done;
    return best;
  },
};

export const tournamentsRepo = {
  async put(t: TournamentRecord): Promise<void> {
    await (await getDb()).put('tournaments', t);
  },
  async get(id: string): Promise<TournamentRecord | undefined> {
    return (await getDb()).get('tournaments', id);
  },
  /** Newest first. */
  async all(): Promise<TournamentRecord[]> {
    const all = await (await getDb()).getAll('tournaments');
    return all.sort((a, b) => b.createdAt - a.createdAt);
  },
  async remove(id: string): Promise<void> {
    await (await getDb()).delete('tournaments', id);
  },
};

/** Keep one entry per player (profile id, or name for guests) with their best score. */
export function mergeDailyEntry(record: DailyRecord, entry: DailyEntry): boolean {
  const same = (e: DailyEntry) =>
    entry.profileId ? e.profileId === entry.profileId : !e.profileId && e.name === entry.name;
  const better = (a: number, b: number) => (record.lowerIsBetter ? a < b : a > b);
  const i = record.entries.findIndex(same);
  if (i >= 0 && !better(entry.score, record.entries[i]!.score)) return false;
  if (i >= 0) record.entries.splice(i, 1);
  record.entries.push(entry);
  record.entries.sort((a, b) => (record.lowerIsBetter ? a.score - b.score : b.score - a.score));
  return true;
}

export const dailyRepo = {
  async get(date: string): Promise<DailyRecord | undefined> {
    return (await getDb()).get('daily', date);
  },
  async all(): Promise<DailyRecord[]> {
    return (await getDb()).getAll('daily');
  },
  /** Record a Daily Challenge score; returns true if it is the player's new best for the day. */
  async record(
    date: string,
    gameId: string,
    result: Pick<GameResult, 'lowerIsBetter' | 'scoreUnit'>,
    entry: DailyEntry,
  ): Promise<boolean> {
    const db = await getDb();
    const tx = db.transaction('daily', 'readwrite');
    const rec: DailyRecord = (await tx.store.get(date)) ?? {
      date,
      gameId,
      lowerIsBetter: !!result.lowerIsBetter,
      scoreUnit: result.scoreUnit,
      entries: [],
    };
    const improved = Number.isFinite(entry.score) && mergeDailyEntry(rec, entry);
    if (improved) await tx.store.put(rec);
    await tx.done;
    return improved;
  },
};
