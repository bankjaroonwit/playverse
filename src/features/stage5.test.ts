import { describe, expect, it } from 'vitest';
import type { GameResult } from '@/core/game/contract';
import { createRng } from '@/core/services';
import type { HistoryEntry, TournamentPlayer, TournamentRecord } from '@/core/storage';
import { manifests } from '@/games';
import {
  ACHIEVEMENTS,
  overallPoints,
  profileStats,
  unlockedAchievements,
  type ProgressData,
} from './achievements/achievements';
import {
  dailyChallenge,
  dailyPool,
  dailyStreak,
  dayNumber,
  localDateKey,
  longestStreak,
} from './daily-challenge/daily';
import {
  champions,
  createTournament,
  endTournament,
  nextMatch,
  pickLineup,
  recordMatch,
  skipMatch,
  tournamentGames,
  tournamentStandings,
} from './tournament/tournament';

const real = manifests.filter((g) => !g.dev);

const rank = (...ids: string[]): GameResult['rankings'] =>
  ids.map((playerId, i) => ({ playerId, rawScore: 10 - i, placement: i + 1 }));

describe('daily challenge', () => {
  it('uses local calendar dates', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dayNumber('2026-12-04') - dayNumber('2026-12-03')).toBe(1);
  });

  it('is the same for everyone on a day and only picks solo games', () => {
    const a = dailyChallenge(manifests, '2026-12-03')!;
    expect(dailyChallenge(manifests, '2026-12-03')).toEqual(a);
    const game = real.find((g) => g.id === a.gameId)!;
    expect(game.modes.solo).toBeTruthy();
    for (const [id, v] of Object.entries(a.settings))
      expect(game.settings!.find((s) => s.id === id)!.options.some((o) => o.value === v)).toBe(true);
    for (const m of a.modifiers) expect(game.modifiers!.some((x) => x.id === m)).toBe(true);
  });

  it('cycles through every solo game before repeating one', () => {
    const pool = dailyPool(manifests);
    expect(pool.length).toBeGreaterThan(5);
    const start = Math.ceil(dayNumber('2026-12-03') / pool.length) * pool.length;
    const ids = new Set<string>();
    for (let d = start; d < start + pool.length; d++) {
      const date = new Date(d * 86_400_000).toISOString().slice(0, 10);
      ids.add(dailyChallenge(manifests, date)!.gameId);
    }
    expect(ids.size).toBe(pool.length);
  });

  it("keeps a day's game once it has been played, even if games are added", () => {
    const today = dailyChallenge(manifests, '2026-12-03')!;
    const other = dailyPool(manifests).find((g) => g.id !== today.gameId)!;
    const locked = dailyChallenge(manifests, '2026-12-03', other.id)!;
    expect(locked.gameId).toBe(other.id);
    expect(dailyChallenge(manifests, '2026-12-03', 'not-a-game')!.gameId).toBe(today.gameId);
  });

  it('counts streaks', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-11-20'];
    expect(dailyStreak(dates, '2026-12-03')).toBe(3);
    expect(dailyStreak(dates, '2026-12-04')).toBe(3); // today not played yet
    expect(dailyStreak(dates, '2026-12-05')).toBe(0);
    expect(longestStreak(dates)).toBe(3);
  });
});

const players: TournamentPlayer[] = ['a', 'b', 'c'].map((id) => ({
  id,
  profileId: `p-${id}`,
  name: id.toUpperCase(),
  colorId: 'p1',
  avatarId: 'owl',
  colorHex: '#000',
}));

describe('tournament', () => {
  it('only offers games the whole group can play together', () => {
    for (const g of tournamentGames(manifests, 3)) expect(g.dev).toBeFalsy();
    expect(tournamentGames(manifests, 1)).toEqual([]);
    expect(
      tournamentGames(manifests, 8).every((g) =>
        Object.entries(g.modes).some(([m, s]) => m !== 'solo' && s.maxPlayers >= 8),
      ),
    ).toBe(true);
  });

  it('picks distinct games spread over categories', () => {
    const ids = pickLineup(manifests, 3, 5, createRng(7));
    expect(new Set(ids).size).toBe(5);
    const cats = new Set(ids.map((id) => real.find((g) => g.id === id)!.category));
    expect(cats.size).toBeGreaterThanOrEqual(4);
  });

  it('adds up placement points and finishes after the last game', () => {
    let t = createTournament({ id: 't', players, gameIds: ['x', 'y', 'z'], now: 1 });
    expect(nextMatch(t)).toBe(0);
    t = recordMatch(t, 0, rank('a', 'b', 'c'), 2);
    t = skipMatch(t, 1, 3);
    expect(t.finishedAt).toBeNull();
    t = recordMatch(t, 2, rank('b', 'a', 'c', 'stranger'), 4);
    expect(t.finishedAt).toBe(4);
    expect(nextMatch(t)).toBe(-1);
    const s = tournamentStandings(t);
    expect(s.map((x) => `${x.playerId}:${x.points}:${x.placement}`)).toEqual(['a:5:1', 'b:5:1', 'c:2:3']);
    expect(champions(t).sort()).toEqual(['a', 'b']);
  });

  it('lists everyone before any game is played and can end early', () => {
    const t = createTournament({ id: 't', players, gameIds: ['x', 'y'], now: 1 });
    expect(tournamentStandings(t).map((s) => s.points)).toEqual([0, 0, 0]);
    const ended = endTournament(t, 9);
    expect(ended.finishedAt).toBe(9);
    expect(ended.matches.every((m) => m.skipped)).toBe(true);
    expect(champions(ended)).toEqual([]);
  });
});

const entry = (i: number, gameId: string, ids: string[], winner = 0): HistoryEntry => ({
  id: `h${i}`,
  gameId,
  mode: ids.length > 1 ? 'passAndPlay' : 'solo',
  playedAt: i,
  players: ids.map((id) => ({
    id: `s-${id}`,
    profileId: id.startsWith('guest') ? null : id,
    name: id,
    colorId: 'p1',
    avatarId: 'owl',
  })),
  result: {
    scoreUnit: 'points',
    rankings: ids.map((id, k) => ({ playerId: `s-${id}`, rawScore: 0, placement: k === winner ? 1 : k + 1 })),
  },
});

const empty = (history: HistoryEntry[], extra: Partial<ProgressData> = {}): ProgressData => ({
  history,
  tournaments: [],
  daily: [],
  highScores: [],
  categories: { g1: 'party', g2: 'brain', g3: 'skill' },
  ...extra,
});

describe('achievements', () => {
  it('have unique ids and text in both languages', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS)
      expect(a.name.th && a.name.en && a.description.th && a.description.en).toBeTruthy();
  });

  it('unlock from history: first game, wins, streaks and parties', () => {
    const h = [
      entry(1, 'g1', ['me']),
      entry(2, 'g1', ['me', 'guest1']),
      entry(3, 'g2', ['me', 'guest1', 'b', 'c']),
      entry(4, 'g3', ['me', 'b']),
    ];
    const s = profileStats('me', empty(h));
    expect(s.games).toBe(4);
    expect(s.wins).toBe(3); // solo games are not wins
    expect(s.bestWinStreak).toBe(3);
    expect(s.biggestParty).toBe(4);
    const got = unlockedAchievements('me', empty(h));
    expect(got).toEqual(
      expect.arrayContaining([
        'first-game',
        'first-win',
        'hat-trick',
        'party',
        'all-rounder',
        'completionist',
      ]),
    );
    expect(got).not.toContain('full-house');
    expect(unlockedAchievements('b', empty(h))).not.toContain('first-win');
  });

  it('count tournament titles, daily streaks and records', () => {
    const t: TournamentRecord = {
      ...createTournament({ id: 't', players, gameIds: ['x'], now: 1 }),
    };
    const won = recordMatch(t, 0, rank('a', 'b', 'c'), 2);
    const data = empty([], {
      tournaments: [won],
      daily: ['2026-12-01', '2026-12-02', '2026-12-03'].map((date) => ({
        date,
        gameId: 'g1',
        lowerIsBetter: false,
        scoreUnit: 'points' as const,
        entries: [{ profileId: 'p-a', name: 'A', score: 1, at: 0 }],
      })),
      highScores: [
        {
          gameId: 'g1',
          lowerIsBetter: false,
          entries: [{ profileId: 'p-a', name: 'A', score: 9, mode: 'solo', at: 0 }],
        },
      ],
    });
    expect(unlockedAchievements('p-a', data)).toEqual(
      expect.arrayContaining(['tournament', 'champion', 'daily', 'daily-3', 'record']),
    );
    expect(unlockedAchievements('p-b', data)).toEqual(['tournament']);
  });

  it('sum overall placement points for profiles only', () => {
    const pts = overallPoints([entry(1, 'g1', ['me', 'guest1', 'b']), entry(2, 'g1', ['me'])]);
    expect(pts.get('me')).toBe(3);
    expect(pts.get('b')).toBe(1);
    expect(pts.has('guest1')).toBe(false);
  });
});
