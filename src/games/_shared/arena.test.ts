import { describe, expect, it } from 'vitest';
import { edgeButtons, matchOver, roundOutcome, soloResult, survivalScore, versusResult } from './arena';

describe('arena rules', () => {
  it('puts buttons on the short edges, solo is full screen', () => {
    expect(edgeButtons(1)[0]).toMatchObject({ w: 1, h: 1 });
    for (const n of [2, 3, 4]) {
      const z = edgeButtons(n);
      expect(z).toHaveLength(n);
      for (const r of z) expect(r.x === 0 || r.x + r.w === 1).toBe(true);
    }
  });

  it('ends rounds with one or zero left and the match at the target', () => {
    expect(roundOutcome(['a', 'b'])).toEqual({ over: false, winner: null });
    expect(roundOutcome(['a'])).toEqual({ over: true, winner: 'a' });
    expect(roundOutcome([])).toEqual({ over: true, winner: null });
    expect(matchOver({ a: 1, b: 2 }, 2)).toBe(true);
    expect(matchOver({ a: 1, b: 1 }, 2)).toBe(false);
  });

  it('scores versus by wins and solo by survival', () => {
    expect(versusResult({ a: 2, b: 1 }).rankings[0]!.playerId).toBe('a');
    expect(survivalScore(12_345, 50)).toBe(173);
    expect(soloResult('p', 99.6).rankings[0]!.rawScore).toBe(100);
  });
});
