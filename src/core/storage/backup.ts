import { getDb } from './db';
import {
  DB_VERSION,
  type DailyRecord,
  type HighScoreTable,
  type HistoryEntry,
  type Profile,
  type TournamentRecord,
} from './schema';

/** JSON backup so players can survive browser storage eviction (docs/ARCHITECTURE.md §5). */
export interface BackupFile {
  app: 'playverse';
  schemaVersion: number;
  exportedAt: string;
  data: {
    profiles: Profile[];
    history: HistoryEntry[];
    highScores: HighScoreTable[];
    /** Since schema v2; older backups simply have none. */
    tournaments?: TournamentRecord[];
    daily?: DailyRecord[];
  };
}

export async function exportBackup(): Promise<BackupFile> {
  const db = await getDb();
  const [profiles, history, highScores, tournaments, daily] = await Promise.all([
    db.getAll('profiles'),
    db.getAll('history'),
    db.getAll('highScores'),
    db.getAll('tournaments'),
    db.getAll('daily'),
  ]);
  return {
    app: 'playverse',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: { profiles, history, highScores, tournaments, daily },
  };
}

export class BackupError extends Error {}

/** Throws BackupError when the file isn't a PLAYVERSE backup this version can read. */
export function parseBackup(text: string): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('not-json');
  }
  const f = json as Partial<BackupFile>;
  if (f?.app !== 'playverse' || typeof f.schemaVersion !== 'number' || !f.data)
    throw new BackupError('not-playverse');
  if (f.schemaVersion > DB_VERSION) throw new BackupError('too-new');
  const { profiles, history, highScores } = f.data;
  if (!Array.isArray(profiles) || !Array.isArray(history) || !Array.isArray(highScores))
    throw new BackupError('malformed');
  const okProfile = (p: Profile) => typeof p?.id === 'string' && typeof p.name === 'string';
  const okHistory = (h: HistoryEntry) =>
    typeof h?.id === 'string' && typeof h.gameId === 'string' && !!h.result;
  const okScores = (s: HighScoreTable) => typeof s?.gameId === 'string' && Array.isArray(s.entries);
  if (!profiles.every(okProfile) || !history.every(okHistory) || !highScores.every(okScores))
    throw new BackupError('malformed');
  const { tournaments = [], daily = [] } = f.data;
  if (!Array.isArray(tournaments) || !Array.isArray(daily)) throw new BackupError('malformed');
  if (!tournaments.every((t) => typeof t?.id === 'string' && Array.isArray(t.matches)))
    throw new BackupError('malformed');
  if (!daily.every((d) => typeof d?.date === 'string' && Array.isArray(d.entries)))
    throw new BackupError('malformed');
  return f as BackupFile;
}

/** Replace all records with the backup's contents (one transaction: all or nothing). */
export async function restoreBackup(file: BackupFile): Promise<void> {
  const db = await getDb();
  const stores = ['profiles', 'history', 'highScores', 'tournaments', 'daily'] as const;
  const tx = db.transaction([...stores], 'readwrite');
  await Promise.all(stores.map((s) => tx.objectStore(s).clear()));
  await Promise.all([
    ...file.data.profiles.map((p) => tx.objectStore('profiles').put(p)),
    ...file.data.history.map((h) => tx.objectStore('history').put(h)),
    ...file.data.highScores.map((s) => tx.objectStore('highScores').put(s)),
    ...(file.data.tournaments ?? []).map((t) => tx.objectStore('tournaments').put(t)),
    ...(file.data.daily ?? []).map((d) => tx.objectStore('daily').put(d)),
  ]);
  await tx.done;
}
