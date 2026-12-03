import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  MINI_GAMES,
  RANKS,
  addHits,
  autoHits,
  buildDeck,
  buildResult,
  cardAction,
  colorTimeLimit,
  countSequence,
  guessBomb,
  hiloCorrect,
  isForbidden,
  leftOf,
  makeColorTrap,
  newBomb,
  pickMini,
  rightOf,
  slapLosers,
} from './logic';

describe('deck', () => {
  it('is a shuffled 52-card deck with no duplicates', () => {
    const deck = buildDeck(createRng(1));
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.rank + c.suit)).size).toBe(52);
    expect(buildDeck(createRng(1))).toEqual(deck);
    expect(buildDeck(createRng(1), 26)).toHaveLength(26);
  });
});

describe('cards', () => {
  it('every rank has an action', () => {
    for (const r of RANKS) expect(cardAction(r).kind).toBeTruthy();
  });

  it('seats: left is the next player clockwise, right the previous', () => {
    expect(leftOf(0, 4)).toBe(1);
    expect(rightOf(0, 4)).toBe(3);
    expect(leftOf(3, 4)).toBe(0);
  });

  it('auto hits follow the card table', () => {
    expect(autoHits(cardAction('A'), 2, 5)).toEqual([2]);
    expect(autoHits(cardAction('4'), 2, 5)).toEqual([3]);
    expect(autoHits(cardAction('6'), 2, 5)).toEqual([1]);
    expect(autoHits(cardAction('5'), 0, 3)).toEqual([0, 1, 2]);
    expect(autoHits(cardAction('8'), 0, 3)).toEqual([]);
    expect(autoHits(cardAction('10'), 1, 3)).toEqual([1]);
    expect(autoHits(cardAction('2'), 0, 3)).toBeNull(); // drawer picks a friend
    expect(autoHits(cardAction('9'), 0, 3)).toBeNull(); // mini-game decides
  });

  it('card 7: numbers ending in or divisible by the digit are skipped', () => {
    expect(isForbidden(7, 7)).toBe(true);
    expect(isForbidden(14, 7)).toBe(true);
    expect(isForbidden(17, 7)).toBe(true);
    expect(isForbidden(15, 7)).toBe(false);
    expect(
      countSequence(3, 10)
        .filter((x) => x.skip)
        .map((x) => x.n),
    ).toEqual([3, 6, 9]);
  });

  it('fewest hits wins', () => {
    const hits = addHits({ a: 0, b: 0, c: 0 }, ['a', 'a', 'b']);
    const r = buildResult(hits, 10);
    expect(r.lowerIsBetter).toBe(true);
    expect(r.rankings.find((x) => x.placement === 1)!.playerId).toBe('c');
  });
});

describe('mini-games (card 9)', () => {
  it('never repeats the previous mini-game', () => {
    const rng = createRng(3);
    let last = pickMini(rng, null);
    for (let i = 0; i < 50; i++) {
      const next = pickMini(rng, last);
      expect(next).not.toBe(last);
      expect(MINI_GAMES).toContain(next);
      last = next;
    }
  });

  it('bomb number closes in until someone hits it', () => {
    let s = { low: 1, high: 100, secret: 42 };
    let r = guessBomb(s, 50);
    expect(r.boom).toBe(false);
    s = r.state;
    expect(s.high).toBe(49);
    r = guessBomb(s, 10);
    expect(r.state.low).toBe(11);
    expect(guessBomb(r.state, 42).boom).toBe(true);
    const b = newBomb(createRng(9));
    expect(b.secret).toBeGreaterThanOrEqual(1);
    expect(b.secret).toBeLessThanOrEqual(100);
  });

  it('colour trap never paints a word in its own colour and speeds up', () => {
    const rng = createRng(5);
    for (let i = 0; i < 100; i++) {
      const t = makeColorTrap(rng);
      expect(t.word).not.toBe(t.ink);
    }
    expect(colorTimeLimit(10)).toBeLessThan(colorTimeLimit(0));
    expect(colorTimeLimit(99)).toBe(900);
  });

  it('higher or lower: ties are safe', () => {
    const c = (rank: (typeof RANKS)[number]) => ({ rank, suit: '♠' as const });
    expect(hiloCorrect(c('5'), c('9'), 'higher')).toBe(true);
    expect(hiloCorrect(c('5'), c('9'), 'lower')).toBe(false);
    expect(hiloCorrect(c('K'), c('A'), 'lower')).toBe(true);
    expect(hiloCorrect(c('7'), c('7'), 'higher')).toBe(true);
  });

  it('slap: early tappers lose, otherwise no-shows, otherwise the slowest', () => {
    expect(
      slapLosers(
        3,
        new Map([
          [0, 50],
          [1, 200],
          [2, 300],
        ]),
        100,
      ),
    ).toEqual([0]);
    expect(
      slapLosers(
        3,
        new Map([
          [0, 150],
          [1, 200],
        ]),
        100,
      ),
    ).toEqual([2]);
    expect(
      slapLosers(
        3,
        new Map([
          [0, 150],
          [1, 400],
          [2, 300],
        ]),
        100,
      ),
    ).toEqual([1]);
  });
});
