import type { DBSchema } from 'idb';
import type { GameResult, Mode } from '@/core/game/contract';

/**
 * Persistent records (docs/ARCHITECTURE.md §5). Bump DB_VERSION and add a step to
 * MIGRATIONS in db.ts whenever a store or index changes.
 */
export const DB_NAME = 'playverse';
export const DB_VERSION = 1;

export interface Profile {
  id: string;
  name: string;
  avatarId: string;
  colorId: string;
  createdAt: number;
  updatedAt: number;
}

/** Player as recorded in history: keeps a snapshot so deleted profiles still display. */
export interface HistoryPlayer {
  id: string; // session player id
  profileId: string | null; // null for guests
  name: string;
  colorId: string;
  avatarId: string;
}

export interface HistoryEntry {
  id: string;
  gameId: string;
  mode: Mode;
  playedAt: number;
  players: HistoryPlayer[];
  result: GameResult;
}

export interface HighScoreEntry {
  profileId: string | null;
  name: string;
  score: number;
  mode: Mode;
  at: number;
}

export interface HighScoreTable {
  gameId: string;
  lowerIsBetter: boolean;
  entries: HighScoreEntry[]; // best first, at most HIGH_SCORE_LIMIT
}

export const HIGH_SCORE_LIMIT = 10;

export interface PlayverseDB extends DBSchema {
  profiles: { key: string; value: Profile; indexes: { byName: string } };
  history: { key: string; value: HistoryEntry; indexes: { byPlayedAt: number; byGameId: string } };
  highScores: { key: string; value: HighScoreTable };
}
