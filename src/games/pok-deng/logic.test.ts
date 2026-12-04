import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import type { Card, Rank, Suit } from '../_shared/cards';
import {
  botDealerDraws,
  canDraw,
  compare,
  dealerSeat,
  evaluate,
  handPoints,
  newDeck,
  roundPayouts,
  settle,
  totalRounds,
} from './logic';

/** "9h" → 9♥, "Ts" → 10♠. */
const c = (s: string): Card => {
  const rank = (s[0] === 'T' ? '10' : s[0]) as Rank;
  const suit = ({ s: '♠', h: '♥', d: '♦', c: '♣' } as Record<string, Suit>)[s[1]!]!;
  return { rank, suit };
};
const h = (...s: string[]) => s.map(c);

describe('pok deng hands', () => {
  it('scores the last digit, face cards and tens are zero', () => {
    expect(handPoints(h('7s', '8h'))).toBe(5);
    expect(handPoints(h('Ks', 'Qh', 'Ad'))).toBe(1);
    expect(handPoints(h('Ts', '9h'))).toBe(9);
  });

  it('pok on two cards only, with deng for a pair or suit', () => {
    expect(evaluate(h('4s', '5h'))).toMatchObject({ kind: 'pok', points: 9, deng: 1 });
    expect(evaluate(h('4s', '4h'))).toMatchObject({ kind: 'pok', points: 8, deng: 2 });
    expect(evaluate(h('3s', '5s'))).toMatchObject({ kind: 'pok', points: 8, deng: 2 });
    expect(evaluate(h('2s', '3h', '4d')).kind).not.toBe('pok');
  });

  it('two-card and three-card deng', () => {
    expect(evaluate(h('2s', '3s')).deng).toBe(2);
    expect(evaluate(h('2s', '2h')).deng).toBe(2);
    expect(evaluate(h('2s', '3h')).deng).toBe(1);
    expect(evaluate(h('2s', '5s', '9s'))).toMatchObject({ kind: 'points', deng: 3 });
    expect(evaluate(h('2s', '5s', '9h'))).toMatchObject({ kind: 'points', deng: 1 });
  });

  it('special three-card hands', () => {
    expect(evaluate(h('7s', '7h', '7d'))).toMatchObject({ kind: 'tong', deng: 5 });
    expect(evaluate(h('4s', '5s', '6s'))).toMatchObject({ kind: 'straightFlush', deng: 5 });
    expect(evaluate(h('4s', '6h', '5d'))).toMatchObject({ kind: 'straight', deng: 3 });
    expect(evaluate(h('As', '2h', '3d')).kind).toBe('straight');
    expect(evaluate(h('Qs', 'Kh', 'Ad'))).toMatchObject({ kind: 'straight', sub: 14 });
    expect(evaluate(h('Ks', 'Ah', '2d')).kind).toBe('points');
    expect(evaluate(h('Js', 'Jh', 'Kd'))).toMatchObject({ kind: 'sian', deng: 3 });
    // J-Q-K is a straight, which ranks above sian.
    expect(evaluate(h('Js', 'Qh', 'Kd')).kind).toBe('straight');
  });

  it('ranks pok > tong > straight flush > straight > sian > points', () => {
    const order = [
      h('4s', '5h'), // pok 9
      h('4s', '4h'), // pok 8
      h('7s', '7h', '7d'),
      h('4s', '5s', '6s'),
      h('4s', '5h', '6d'),
      h('Js', 'Jh', 'Kd'),
      h('Ts', '9h', 'Kd'), // 9 points
      h('Ts', 'Kh', 'Qd'), // 0 points
    ].map(evaluate);
    for (let i = 0; i < order.length - 1; i++) {
      expect(compare(order[i]!, order[i + 1]!)).toBe(1);
      expect(compare(order[i + 1]!, order[i]!)).toBe(-1);
    }
    expect(compare(evaluate(h('2s', '5h')), evaluate(h('3d', '4c')))).toBe(0);
  });

  it('only non-pok two-card hands may draw', () => {
    expect(canDraw(h('2s', '3h'))).toBe(true);
    expect(canDraw(h('4s', '5h'))).toBe(false);
    expect(canDraw(h('2s', '3h', '4d'))).toBe(false);
  });
});

describe('pok deng payouts', () => {
  it('winner is paid at their own deng', () => {
    expect(settle(evaluate(h('4s', '5s')), evaluate(h('2s', '3h')))).toBe(20); // pok 9, 2 deng
    expect(settle(evaluate(h('2s', '3h')), evaluate(h('7s', '7h', '7d')))).toBe(-50); // dealer tong
    expect(settle(evaluate(h('2s', '5h')), evaluate(h('3d', '4c')))).toBe(0);
  });

  it('the dealer gets the opposite of the players', () => {
    const p = roundPayouts({ d: h('2s', '3h'), a: h('4s', '5s'), b: h('Ts', 'Kh') }, 'd');
    expect(p).toEqual({ d: -20 + 10, a: 20, b: -10 });
  });
});

describe('pok deng table', () => {
  it('deck has 52 different cards', () => {
    const d = newDeck(createRng(3));
    expect(new Set(d.map((x) => x.rank + x.suit)).size).toBe(52);
  });

  it('rotating dealer: everyone deals equally', () => {
    expect(totalRounds(10, 3, true)).toBe(12);
    expect(totalRounds(10, 3, false)).toBe(10);
    expect([0, 1, 2, 3].map((r) => dealerSeat(r, 3, true))).toEqual([0, 1, 2, 0]);
    expect(dealerSeat(2, 3, false)).toBeNull();
  });

  it('app dealer draws on low points and stands on 5+', () => {
    const rng = createRng(1);
    expect(botDealerDraws(h('Ks', '3h'), rng)).toBe(true);
    expect(botDealerDraws(h('2s', '3h'), rng)).toBe(false);
    expect(botDealerDraws(h('4s', '5h'), rng)).toBe(false);
  });
});
