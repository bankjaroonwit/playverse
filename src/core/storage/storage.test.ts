import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { openPlayverseDb, setDbForTests } from './db';
import { exportBackup, parseBackup, restoreBackup, BackupError } from './backup';
import { highScoresRepo, historyRepo, insertHighScore, profilesRepo } from './repositories';
import type { HighScoreTable } from './schema';

let n = 0;
beforeEach(() => {
  setDbForTests(openPlayverseDb(`test-${++n}`));
});

const result = (scores: Record<string, number>, lowerIsBetter = false) => ({
  rankings: Object.entries(scores).map(([playerId, rawScore], i) => ({
    playerId,
    rawScore,
    placement: i + 1,
  })),
  scoreUnit: 'points' as const,
  lowerIsBetter,
});

describe('repositories', () => {
  it('stores and removes profiles in creation order', async () => {
    await profilesRepo.put({
      id: 'b',
      name: 'B',
      avatarId: 'cat',
      colorId: 'p1',
      createdAt: 2,
      updatedAt: 2,
    });
    await profilesRepo.put({
      id: 'a',
      name: 'A',
      avatarId: 'owl',
      colorId: 'p2',
      createdAt: 1,
      updatedAt: 1,
    });
    expect((await profilesRepo.list()).map((p) => p.id)).toEqual(['a', 'b']);
    await profilesRepo.remove('a');
    expect(await profilesRepo.list()).toHaveLength(1);
  });

  it('returns recent history newest first', async () => {
    for (let i = 1; i <= 4; i++) {
      await historyRepo.add({
        id: `h${i}`,
        gameId: 'g',
        mode: 'solo',
        playedAt: i,
        players: [],
        result: result({}),
      });
    }
    expect((await historyRepo.recent(2)).map((h) => h.id)).toEqual(['h4', 'h3']);
  });

  it('keeps a best-first top-10 table and reports the rank reached', async () => {
    const players = [
      { id: 'a', profileId: 'pa', name: 'A' },
      { id: 'b', profileId: null, name: 'Guest' },
    ];
    expect(await highScoresRepo.record('g', result({ a: 10, b: 4 }), players, 'passAndPlay')).toBe(0);
    expect(await highScoresRepo.record('g', result({ a: 7 }), players, 'solo')).toBe(1);
    const table = await highScoresRepo.get('g');
    expect(table!.entries.map((e) => e.score)).toEqual([10, 7, 4]);
  });

  it('respects lower-is-better and the 10-entry limit', () => {
    const table: HighScoreTable = { gameId: 'g', lowerIsBetter: true, entries: [] };
    for (let i = 20; i > 0; i--)
      insertHighScore(table, { profileId: null, name: 'x', score: i * 10, mode: 'solo', at: 0 });
    expect(table.entries).toHaveLength(10);
    expect(table.entries[0]!.score).toBe(10);
    expect(insertHighScore(table, { profileId: null, name: 'x', score: 999, mode: 'solo', at: 0 })).toBe(-1);
  });
});

describe('backup', () => {
  it('round-trips through export, parse and restore', async () => {
    await profilesRepo.put({
      id: 'a',
      name: 'A',
      avatarId: 'owl',
      colorId: 'p2',
      createdAt: 1,
      updatedAt: 1,
    });
    const text = JSON.stringify(await exportBackup());
    await profilesRepo.remove('a');
    await profilesRepo.put({
      id: 'z',
      name: 'Z',
      avatarId: 'owl',
      colorId: 'p2',
      createdAt: 1,
      updatedAt: 1,
    });
    await restoreBackup(parseBackup(text));
    expect((await profilesRepo.list()).map((p) => p.id)).toEqual(['a']);
  });

  it('rejects files that are not PLAYVERSE backups', () => {
    expect(() => parseBackup('nope')).toThrow(BackupError);
    expect(() => parseBackup('{"app":"other"}')).toThrow(BackupError);
    expect(() =>
      parseBackup(
        JSON.stringify({
          app: 'playverse',
          schemaVersion: 999,
          data: { profiles: [], history: [], highScores: [] },
        }),
      ),
    ).toThrow(BackupError);
    expect(() =>
      parseBackup(
        JSON.stringify({
          app: 'playverse',
          schemaVersion: 1,
          data: { profiles: [{}], history: [], highScores: [] },
        }),
      ),
    ).toThrow(BackupError);
  });
});
