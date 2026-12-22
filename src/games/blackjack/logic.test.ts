import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import type { Rank } from '../_shared/cards';
import {
  LIMITS,
  RESHUFFLE_AT,
  canMove,
  deal,
  dealerDraws,
  isNatural,
  newShoe,
  nextTurn,
  play,
  settle,
  total,
  type BjCard,
  type Hand,
  type Move,
  type Table,
} from './logic';

const c = (rank: Rank): BjCard => ({ rank, suit: '♠' });
const J: BjCard = { rank: 'A', suit: '♠', wild: true };
const cs = (...r: Rank[]) => r.map(c);
const stack = (...r: Rank[]) => {
  const cards = cs(...r);
  return () => cards.shift()!;
};
const hand = (cards: BjCard[], more: Partial<Hand> = {}): Hand => ({
  cards,
  bet: 20,
  doubled: false,
  split: false,
  done: true,
  ...more,
});
const table = (h: Hand, dealer: BjCard[], limit = 21): Table => ({ seats: [[h]], dealer, limit });

describe('blackjack totals', () => {
  it('counts aces as 11 only when they fit', () => {
    expect(total(cs('A', '6'))).toEqual({ value: 17, soft: true });
    expect(total(cs('A', '6', 'K'))).toEqual({ value: 17, soft: false });
    expect(total(cs('A', 'A', '9')).value).toBe(21);
    expect(total(cs('K', 'Q', '2')).value).toBe(22);
  });
  it('a joker takes the best value from 1 to 11', () => {
    expect(total([c('5'), J]).value).toBe(16);
    expect(total([c('K'), c('4'), J]).value).toBe(21);
    expect(total([c('K'), c('Q'), J]).value).toBe(21);
    expect(total([c('K'), c('Q'), c('A'), J]).value).toBe(22);
    expect(total([c('A'), J]).value).toBe(21);
  });
  it('uses the round’s limit', () => {
    expect(total(cs('A', 'A'), 24).value).toBe(22);
    expect(total(cs('K', '5', 'A'), 26).value).toBe(26);
  });
  it('knows a natural', () => {
    expect(isNatural(cs('A', 'K'))).toBe(true);
    expect(isNatural(cs('7', '7', '7'))).toBe(false);
    expect(isNatural([J, c('Q')])).toBe(true);
    expect(isNatural([J, c('9')])).toBe(false);
  });
});

describe('blackjack play', () => {
  it('deals two each and skips a natural', () => {
    // first cards: A, 9; dealer up 5; seconds: K, 8; hole 6
    const t = deal(stack('A', '9', '5', 'K', '8', '6'), [20, 20]);
    expect(t.dealer.map((x) => x.rank)).toEqual(['5', '6']);
    expect(nextTurn(t)).toEqual({ seat: 1, hand: 0 });
  });
  it('double adds one card, doubles the bet and ends the hand', () => {
    const t = play(
      table(hand(cs('6', '5'), { done: false }), cs('9', '9')),
      { seat: 0, hand: 0 },
      'double',
      stack('2'),
    );
    expect(t.seats[0]![0]).toMatchObject({ bet: 40, doubled: true, done: true });
    expect(settle(t.seats[0]![0]!, t)).toEqual({ outcome: 'lose', gain: -40 });
  });
  it('splits a pair once; split aces stop; 21 after a split is no blackjack', () => {
    const at = { seat: 0, hand: 0 };
    const eights = play(
      table(hand(cs('8', '8'), { done: false }), cs('9', '9')),
      at,
      'split',
      stack('8', '3'),
    );
    expect(eights.seats[0]).toHaveLength(2);
    expect(canMove(eights, at, 'split')).toBe(false);
    const aces = play(table(hand(cs('A', 'A'), { done: false }), cs('9', '9')), at, 'split', stack('K', '3'));
    expect(nextTurn(aces)).toBeNull();
    expect(settle(aces.seats[0]![0]!, aces)).toEqual({ outcome: 'win', gain: 20 });
  });
  it('the dealer draws to 17, and not when nobody is left', () => {
    const ok = hand(cs('K', '8'));
    expect(dealerDraws(table(ok, cs('K', '6')))).toBe(true);
    expect(dealerDraws(table(ok, cs('A', '6')))).toBe(false);
    expect(dealerDraws(table(ok, cs('K', '7'), 25))).toBe(true);
    expect(dealerDraws(table(hand(cs('K', '8', '9')), cs('K', '6')))).toBe(false);
    expect(dealerDraws(table(hand(cs('A', 'K')), cs('K', '6')))).toBe(false);
  });
  it('pays 3:2 for a natural, returns ties, and a bust loses even if the dealer busts', () => {
    const pay = (h: BjCard[], d: BjCard[]) => settle(hand(h), table(hand(h), d));
    expect(pay(cs('A', 'K'), cs('7', '7', '7'))).toEqual({ outcome: 'blackjack', gain: 30 });
    expect(pay(cs('A', 'K'), cs('A', 'Q')).gain).toBe(0);
    expect(pay(cs('7', '7', '7'), cs('A', 'Q')).gain).toBe(-20);
    expect(pay(cs('K', '9'), cs('10', '9')).outcome).toBe('push');
    expect(pay(cs('K', '9', '5'), cs('10', '6', '8')).outcome).toBe('bust');
    expect(pay(cs('K', '2'), cs('10', '6', '8')).gain).toBe(20);
  });
});

it('random tables of 8 always finish within a shoe’s reserve, for every limit', () => {
  const rng = createRng(7);
  for (let r = 0; r < 600; r++) {
    const shoe = newShoe(rng, r % 2 === 0).slice(0, RESHUFFLE_AT);
    const draw = () => {
      const card = shoe.pop();
      if (!card) throw new Error('shoe ran dry');
      return card;
    };
    const limit = LIMITS[r % LIMITS.length]!;
    let t = deal(draw, Array(8).fill(10), limit);
    for (let at = nextTurn(t); at; at = nextTurn(t)) {
      const moves = (['hit', 'stand', 'double', 'split'] as Move[]).filter((m) => canMove(t, at!, m));
      t = play(t, at, rng.pick(moves), draw);
    }
    while (dealerDraws(t)) t = { ...t, dealer: [...t.dealer, draw()] };
    for (const h of t.seats.flat()) expect(Math.abs(settle(h, t).gain)).toBeLessThanOrEqual(20);
  }
});
