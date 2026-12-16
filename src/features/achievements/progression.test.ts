import { describe, expect, it } from 'vitest';
import type { Mode } from '@/core/game/contract';
import type { DailyRecord, HistoryEntry } from '@/core/storage';
import { profileStats, type ProgressData } from './achievements';
import { XP, gameRecords, levelFor, matchXp, nemesis, profileXp, rankFor, xpToNext } from './progression';

/** `ids` in finishing order; ids starting with "guest" have no profile. */
const entry = (i: number, gameId: string, ids: string[], at = i, mode?: Mode): HistoryEntry => ({
  id: `h${i}`,
  gameId,
  mode: mode ?? (ids.length > 1 ? 'passAndPlay' : 'solo'),
  playedAt: at,
  players: ids.map((id) => ({
    id: `s-${id}`,
    profileId: id.startsWith('guest') ? null : id,
    name: id,
    colorId: 'p1',
    avatarId: 'owl',
  })),
  result: {
    scoreUnit: 'points',
    rankings: ids.map((id, k) => ({ playerId: `s-${id}`, rawScore: 0, placement: k + 1 })),
  },
});

const data = (history: HistoryEntry[], extra: Partial<ProgressData> = {}): ProgressData => ({
  history,
  tournaments: [],
  daily: [],
  highScores: [],
  categories: { g1: 'party', g2: 'brain' },
  ...extra,
});

describe('progression', () => {
  it('gives XP for playing, beating people and winning', () => {
    const h = entry(1, 'g1', ['me', 'a', 'b']);
    expect(matchXp(h, 's-me')).toBe(XP.play + 2 * XP.beat + XP.win);
    expect(matchXp(h, 's-a')).toBe(XP.play + XP.beat);
    expect(matchXp(h, 's-b')).toBe(XP.play);
    expect(matchXp(entry(2, 'g1', ['me']), 's-me')).toBe(XP.play);
  });

  it('adds a first-time bonus per game and daily days', () => {
    const h = [entry(1, 'g1', ['me']), entry(2, 'g1', ['me']), entry(3, 'g2', ['me'])];
    const daily: DailyRecord[] = [
      {
        date: '2026-12-01',
        gameId: 'g1',
        lowerIsBetter: false,
        scoreUnit: 'points',
        entries: [{ profileId: 'me', name: 'me', score: 1, at: 1 }],
      },
    ];
    expect(profileXp('me', data(h))).toBe(3 * XP.play + 2 * XP.newGame);
    expect(profileXp('me', data(h, { daily }))).toBe(3 * XP.play + 2 * XP.newGame + XP.daily);
    expect(profileXp('nobody', data(h))).toBe(0);
  });

  it('turns XP into levels and ranks', () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toEqual({ level: 2, into: 0, need: 150 });
    expect(levelFor(100 + 150 + 10)).toEqual({ level: 3, into: 10, need: 200 });
    expect(xpToNext(5)).toBe(300);
    expect(rankFor(1).name.en).toBe('Rookie');
    expect(rankFor(9).name.en).toBe('Player');
    expect(rankFor(30).name.en).toBe('Legend');
  });

  it('keeps per-game records and finds the nemesis', () => {
    const h = [
      entry(1, 'g1', ['rival', 'me']),
      entry(2, 'g1', ['rival', 'me']),
      entry(3, 'g2', ['me', 'rival']),
      entry(4, 'g1', ['guestBob', 'me']),
      entry(5, 'g2', ['me']),
    ];
    const recs = gameRecords('me', h);
    expect(recs[0]).toMatchObject({ gameId: 'g1', plays: 3, versus: 3, wins: 0 });
    expect(recs[1]).toMatchObject({ gameId: 'g2', plays: 2, versus: 1, wins: 1 });
    expect(nemesis('me', h)).toMatchObject({ name: 'rival', lostTo: 2, beat: 1 });
    expect(nemesis('rival', h)).toMatchObject({ name: 'me', lostTo: 1 });
    expect(nemesis('me', [entry(1, 'g1', ['me', 'a'])])).toBeNull();
  });

  it('feeds the new achievement stats', () => {
    const day = new Date(2026, 11, 1, 2, 30).getTime();
    const h = [
      ...Array.from({ length: 10 }, (_, i) => entry(i, 'g1', ['me', `p${i}`], day + i * 1000)),
      entry(20, 'g2', ['me'], day + 50_000, 'solo'),
      entry(21, 'g2', ['me', 'p1'], day + 60_000, 'sameScreen'),
    ];
    const s = profileStats('me', data(h));
    expect(s.bestDay).toBe(12);
    expect(s.nightGames).toBe(12);
    expect(s.mostOneGame).toBe(10);
    expect(s.people).toBe(10);
    expect(s.modes).toBe(3);
    expect(s.level).toBe(levelFor(s.xp).level);
  });
});
