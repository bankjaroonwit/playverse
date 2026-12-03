import { openDB, type IDBPDatabase } from 'idb';
import { DB_NAME, DB_VERSION, type PlayverseDB } from './schema';

export type PlayverseDatabase = IDBPDatabase<PlayverseDB>;

/** One step per schema version. Index = target version - 1. Never edit a shipped step. */
const MIGRATIONS: ((db: PlayverseDatabase) => void)[] = [
  // v1
  (db) => {
    const profiles = db.createObjectStore('profiles', { keyPath: 'id' });
    profiles.createIndex('byName', 'name');
    const history = db.createObjectStore('history', { keyPath: 'id' });
    history.createIndex('byPlayedAt', 'playedAt');
    history.createIndex('byGameId', 'gameId');
    db.createObjectStore('highScores', { keyPath: 'gameId' });
  },
  // v2 (Stage 5): tournaments and Daily Challenge results
  (db) => {
    db.createObjectStore('tournaments', { keyPath: 'id' }).createIndex('byCreatedAt', 'createdAt');
    db.createObjectStore('daily', { keyPath: 'date' });
  },
];

let dbPromise: Promise<PlayverseDatabase> | null = null;

export function openPlayverseDb(name = DB_NAME): Promise<PlayverseDatabase> {
  return openDB<PlayverseDB>(name, DB_VERSION, {
    upgrade(db, oldVersion) {
      for (let v = oldVersion; v < DB_VERSION; v++) MIGRATIONS[v]!(db);
    },
    blocking() {
      // Another tab is upgrading: close so it can proceed.
      void dbPromise?.then((db) => db.close());
      dbPromise = null;
    },
  });
}

/** Shared connection for the app. */
export function getDb(): Promise<PlayverseDatabase> {
  if (!dbPromise) {
    dbPromise = openPlayverseDb();
    dbPromise.catch(() => (dbPromise = null));
  }
  return dbPromise;
}

/** Test helper: use a specific database instead of the shared one. */
export function setDbForTests(db: Promise<PlayverseDatabase> | null) {
  dbPromise = db;
}

/**
 * Ask the browser not to evict our data (docs/LOCAL_MULTIPLAYER.md, iOS 7-day rule).
 * Returns whether storage is persistent.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
