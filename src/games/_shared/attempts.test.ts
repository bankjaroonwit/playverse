import { describe, expect, it } from 'vitest';
import { attemptOrder, bestResult, improveBest } from './attempts';

describe('attempt runner rules', () => {
  it('plays round by round in seat order', () => {
    expect(attemptOrder(2, 2)).toEqual([
      { player: 0, attempt: 0 },
      { player: 1, attempt: 0 },
      { player: 0, attempt: 1 },
      { player: 1, attempt: 1 },
    ]);
    expect(attemptOrder(1, 1)).toHaveLength(1);
  });

  it('keeps the best run and reports the improvement', () => {
    let s = improveBest({}, 'a', 50);
    expect(s).toMatchObject({ delta: 50, record: true });
    s = improveBest(s.best, 'a', 30);
    expect(s).toMatchObject({ delta: 0, record: false, best: { a: 50 } });
    s = improveBest(s.best, 'a', 80);
    expect(s.delta).toBe(30);
    const r = bestResult({ a: 80, b: 90 }, 'points', { x: 1 });
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats).toEqual({ x: 1 });
  });
});
