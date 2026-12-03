import { describe, expect, it } from 'vitest';
import { combineStandings, formatScore, placementPoints, rankScores, resultFromScores } from '.';

describe('rankScores', () => {
  it('uses competition ranking with ties', () => {
    const r = rankScores([
      { playerId: 'a', rawScore: 5 },
      { playerId: 'b', rawScore: 9 },
      { playerId: 'c', rawScore: 9 },
      { playerId: 'd', rawScore: 1 },
    ]);
    expect(r.map((x) => [x.playerId, x.placement])).toEqual([
      ['b', 1],
      ['c', 1],
      ['a', 3],
      ['d', 4],
    ]);
  });

  it('supports lower-is-better and ranks non-finite scores last', () => {
    const r = rankScores(
      [
        { playerId: 'slow', rawScore: 420 },
        { playerId: 'fast', rawScore: 180 },
        { playerId: 'dnf', rawScore: Number.NaN },
      ],
      true,
    );
    expect(r.map((x) => x.playerId)).toEqual(['fast', 'slow', 'dnf']);
  });

  it('builds a GameResult from a score map', () => {
    const res = resultFromScores({ a: 1, b: 2 }, { scoreUnit: 'count' });
    expect(res.scoreUnit).toBe('count');
    expect(res.rankings[0]).toEqual({ playerId: 'b', rawScore: 2, placement: 1 });
  });
});

describe('placementPoints', () => {
  it('gives N..1 points and averages ties (docs example)', () => {
    const pts = placementPoints([
      { playerId: 'a', rawScore: 9, placement: 1 },
      { playerId: 'b', rawScore: 9, placement: 1 },
      { playerId: 'c', rawScore: 5, placement: 3 },
      { playerId: 'd', rawScore: 1, placement: 4 },
    ]);
    expect(pts).toEqual({ a: 3.5, b: 3.5, c: 2, d: 1 });
  });
});

describe('combineStandings', () => {
  it('sums placement points across games and counts wins', () => {
    const g1 = {
      rankings: rankScores([
        { playerId: 'a', rawScore: 3 },
        { playerId: 'b', rawScore: 1 },
      ]),
    };
    const g2 = {
      rankings: rankScores([
        { playerId: 'a', rawScore: 0 },
        { playerId: 'b', rawScore: 7 },
      ]),
    };
    const g3 = {
      rankings: rankScores([
        { playerId: 'a', rawScore: 5 },
        { playerId: 'b', rawScore: 2 },
      ]),
    };
    const s = combineStandings([g1, g2, g3]);
    expect(s[0]).toEqual({ playerId: 'a', points: 5, wins: 2, placement: 1 });
    expect(s[1]).toEqual({ playerId: 'b', points: 4, wins: 1, placement: 2 });
  });
});

describe('formatScore', () => {
  it('adds units where they help', () => {
    expect(formatScore(211.4, 'ms')).toBe('211 ms');
    expect(formatScore(3, 'level')).toBe('Lv 3');
    expect(formatScore(12, 'points')).toBe('12');
  });
});
