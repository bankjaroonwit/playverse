import { describe, expect, it } from 'vitest';
import { TurnOrder } from '.';

describe('TurnOrder', () => {
  it('cycles players and counts rounds and turns', () => {
    const t = new TurnOrder(['a', 'b', 'c']);
    expect(t.current).toBe('a');
    expect(t.peekNext()).toBe('b');
    expect([t.next(), t.next()]).toEqual(['b', 'c']);
    expect(t.round).toBe(1);
    expect(t.next()).toBe('a');
    expect(t.round).toBe(2);
    expect(t.turn).toBe(4);
    t.reset();
    expect([t.current, t.round, t.turn]).toEqual(['a', 1, 1]);
  });

  it('rejects an empty order', () => {
    expect(() => new TurnOrder([])).toThrow();
  });
});
