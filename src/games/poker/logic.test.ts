import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import type { Card } from '../_shared/cards';
import {
  act,
  bestHand,
  blindsFor,
  botAction,
  equity,
  nextDealer,
  options,
  payout,
  pot,
  rank5,
  showdown,
  startHand,
  type Table,
} from './logic';

const C = (s: string): Card[] =>
  s.split(' ').map((x) => ({ rank: x.slice(0, -1) as Card['rank'], suit: x.slice(-1) as Card['suit'] }));

const players = (chips: number[]) =>
  chips.map((c, i) => ({ id: `p${i}`, name: `P${i}`, bot: false, chips: c }));

/** Total chips on the table (stacks + bets) must never change. */
const totalChips = (t: Table) => t.seats.reduce((s, x) => s + x.chips + x.total, 0);

describe('hand ranking', () => {
  it('orders every category', () => {
    const hands = [
      'A♠ K♦ 9♣ 7♥ 3♠',
      '2♠ 2♦ 9♣ 7♥ 3♠',
      '2♠ 2♦ 9♣ 9♥ 3♠',
      '2♠ 2♦ 2♣ 9♥ 3♠',
      '5♠ 6♦ 7♣ 8♥ 9♠',
      '2♥ 6♥ 9♥ J♥ K♥',
      '2♠ 2♦ 2♣ 9♥ 9♠',
      '2♠ 2♦ 2♣ 2♥ 9♠',
      '5♥ 6♥ 7♥ 8♥ 9♥',
    ].map((h) => rank5(C(h)));
    for (let i = 1; i < hands.length; i++) expect(hands[i]!.score).toBeGreaterThan(hands[i - 1]!.score);
    expect(hands.map((h) => h.category)).toEqual([
      'high',
      'pair',
      'twoPair',
      'trips',
      'straight',
      'flush',
      'fullHouse',
      'quads',
      'straightFlush',
    ]);
  });

  it('handles the wheel and kickers', () => {
    const wheel = rank5(C('A♠ 2♦ 3♣ 4♥ 5♠'));
    expect(wheel.category).toBe('straight');
    expect(wheel.score).toBeLessThan(rank5(C('2♠ 3♦ 4♣ 5♥ 6♠')).score);
    expect(rank5(C('K♠ K♦ A♣ 4♥ 3♠')).score).toBeGreaterThan(rank5(C('K♣ K♥ Q♣ J♥ 9♠')).score);
    expect(rank5(C('K♠ K♦ A♣ 4♥ 3♠')).score).toBe(rank5(C('K♣ K♥ A♦ 4♣ 3♦')).score);
  });

  it('two hole cards alone are never a flush or straight', () => {
    expect(bestHand(C('A♥ K♥')).category).toBe('high');
    expect(bestHand(C('9♠ 10♠')).category).toBe('high');
    expect(bestHand(C('7♦ 7♣')).category).toBe('pair');
    expect(bestHand(C('A♥ K♥')).score).toBeGreaterThan(bestHand(C('A♣ Q♥')).score);
    expect(bestHand(C('2♦ 2♣')).score).toBeGreaterThan(bestHand(C('A♥ K♥')).score);
  });

  it('picks the best five of seven', () => {
    const r = bestHand(C('A♥ K♥ Q♥ J♥ 2♣ 10♥ 2♦'));
    expect(r.category).toBe('straightFlush');
    expect(bestHand(C('9♠ 9♦ 4♣ 4♥ 2♠ 2♦ A♣')).category).toBe('twoPair');
  });
});

describe('betting', () => {
  it('posts blinds and lets the big blind check its option', () => {
    let t = startHand(players([1000, 1000, 1000]), 0, 10, 20, createRng(1));
    expect(t.seats[1]!.bet).toBe(10);
    expect(t.seats[2]!.bet).toBe(20);
    expect(t.toAct).toBe(0); // under the gun
    t = act(t, { type: 'call' });
    t = act(t, { type: 'call' });
    expect(t.toAct).toBe(2);
    expect(options(t).canCheck).toBe(true);
    t = act(t, { type: 'check' });
    expect(t.street).toBe('flop');
    expect(t.board).toHaveLength(3);
    expect(pot(t)).toBe(60);
  });

  it('heads-up: the dealer posts the small blind and acts first preflop', () => {
    const t = startHand(players([1000, 1000]), 0, 10, 20, createRng(1));
    expect(t.seats[0]!.bet).toBe(10);
    expect(t.toAct).toBe(0);
  });

  it('a raise reopens the action and sets the minimum re-raise', () => {
    let t = startHand(players([1000, 1000, 1000]), 0, 10, 20, createRng(2));
    t = act(t, { type: 'raise', to: 60 });
    expect(t.currentBet).toBe(60);
    expect(options(t).minRaiseTo).toBe(100);
    t = act(t, { type: 'call' });
    t = act(t, { type: 'raise', to: 200 });
    expect(t.toAct).toBe(0);
    expect(t.street).toBe('preflop');
  });

  it('everyone folding hands the pot over uncontested', () => {
    let t = startHand(players([1000, 1000, 1000]), 0, 10, 20, createRng(3));
    t = act(t, { type: 'fold' });
    t = act(t, { type: 'fold' });
    expect(t.street).toBe('showdown');
    const r = showdown(t);
    expect(r.uncontested).toBe(true);
    expect(r.won).toEqual({ 2: 30 });
    expect(payout(t, r)).toEqual([1000, 990, 1010]);
  });

  it('all-in runs the board out to the river', () => {
    let t = startHand(players([1000, 1000]), 0, 10, 20, createRng(4));
    t = act(t, { type: 'allin' });
    t = act(t, { type: 'call' });
    expect(t.street).toBe('showdown');
    expect(t.board).toHaveLength(5);
    expect(t.toAct).toBe(-1);
  });

  it('builds side pots for a short all-in', () => {
    let t = startHand(players([100, 1000, 1000]), 2, 10, 20, createRng(5));
    // Seat 0 (small blind) is short.
    t.seats[0]!.cards = C('A♠ A♦');
    t.seats[1]!.cards = C('K♠ K♦');
    t.seats[2]!.cards = C('7♣ 2♦');
    while (t.street !== 'showdown') {
      const o = options(t);
      t = act(t, t.seats[t.toAct]!.chips > 0 && o.canRaise ? { type: 'allin' } : { type: 'call' });
    }
    t.board = C('3♠ 8♦ 9♣ J♥ 4♣');
    const r = showdown(t);
    expect(r.pots).toHaveLength(2);
    expect(r.pots[0]).toEqual({ amount: 300, winners: [0] });
    expect(r.pots[1]!.winners).toEqual([1]);
    expect(Object.values(r.won).reduce((a, b) => a + b, 0)).toBe(pot(t));
  });

  it('splits a tied pot', () => {
    let t = startHand(players([500, 500]), 0, 10, 20, createRng(6));
    t = act(t, { type: 'call' });
    t = act(t, { type: 'check' });
    t.seats[0]!.cards = C('2♠ 3♦');
    t.seats[1]!.cards = C('2♣ 3♥');
    while (t.street !== 'showdown') t = act(t, { type: 'check' });
    t.board = C('A♠ K♦ Q♣ J♥ 10♣');
    expect(showdown(t).won).toEqual({ 0: 20, 1: 20 });
  });

  it('chips are conserved through many random bot hands', { timeout: 60_000 }, () => {
    const rng = createRng(9);
    let chips = [1000, 1000, 1000, 1000];
    let dealer = 0;
    for (let h = 0; h < 15 && chips.filter((c) => c > 0).length > 1; h++) {
      let t = startHand(players(chips), dealer, 10, 20, rng);
      const before = totalChips(t);
      for (let guard = 0; t.street !== 'showdown' && guard < 200; guard++) {
        t = act(t, botAction(t, rng));
        expect(totalChips(t)).toBe(before);
      }
      chips = payout(t, showdown(t));
      expect(chips.reduce((a, b) => a + b, 0)).toBe(4000);
      dealer = nextDealer(chips, dealer);
    }
  });
});

describe('extras', () => {
  it('blinds grow by half every few hands', () => {
    expect(blindsFor(0, 20, 5)).toEqual([10, 20]);
    expect(blindsFor(5, 20, 5)).toEqual([15, 30]);
    expect(blindsFor(9, 20, 0)).toEqual([10, 20]);
  });

  it('equity: aces beat a random hand most of the time', () => {
    expect(equity(C('A♠ A♦'), [], 1, createRng(1), 400)).toBeGreaterThan(0.75);
    expect(equity(C('7♣ 2♦'), [], 1, createRng(1), 400)).toBeLessThan(0.45);
  });

  it('the dealer button skips busted seats', () => {
    expect(nextDealer([100, 0, 50], 0)).toBe(2);
  });
});
