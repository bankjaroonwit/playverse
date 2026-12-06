import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import type { Card, Rank } from '../_shared/cards';
import { bankerDraws, cardValue, dealCoup, newShoe, outcome, payout, total, roadStats } from './logic';

const c = (rank: Rank): Card => ({ rank, suit: '♠' });
/** A stack dealt in order: P1, B1, P2, B2, then third cards. */
const stack = (...ranks: Rank[]) => {
  const cards = ranks.map(c);
  return () => cards.shift()!;
};

describe('baccarat values', () => {
  it('counts A as 1 and tens/faces as 0, keeping the last digit', () => {
    expect([c('A'), c('9'), c('10'), c('K')].map(cardValue)).toEqual([1, 9, 0, 0]);
    expect(total([c('7'), c('6')])).toBe(3);
  });

  it('an 8-deck shoe has 416 cards', () => {
    expect(newShoe(createRng(1))).toHaveLength(416);
  });
});

describe('baccarat drawing rules', () => {
  it('a natural stops the deal', () => {
    const coup = dealCoup(stack('4', '2', '4', '3')); // P 8, B 5
    expect(coup.player).toHaveLength(2);
    expect(coup.banker).toHaveLength(2);
    expect(outcome(coup)).toBe('player');
  });

  it('player stands on 6–7; banker then draws on 0–5', () => {
    const coup = dealCoup(stack('3', '2', '3', '3', '9')); // P 6 stands, B 5 draws 9 → 4
    expect(coup.player).toHaveLength(2);
    expect(coup.banker).toHaveLength(3);
    expect(coup.order).toEqual(['player', 'banker', 'player', 'banker', 'banker']);
    expect(outcome(coup)).toBe('player');
  });

  it('player draws on 0–5', () => {
    const coup = dealCoup(stack('2', '3', '3', '4', '8')); // P 5 draws 8 → 3; B 7 stands
    expect(coup.player).toHaveLength(3);
    expect(coup.banker).toHaveLength(2);
    expect(outcome(coup)).toBe('banker');
  });

  it('banker tableau after the player draws', () => {
    const draws = (b: number, p: number) =>
      bankerDraws(b, c(String(p === 0 ? 10 : p === 1 ? 'A' : p) as Rank));
    for (const p of [0, 5, 9]) expect(draws(2, p)).toBe(true);
    expect(draws(3, 8)).toBe(false);
    expect(draws(3, 9)).toBe(true);
    expect([0, 1, 2, 7, 8, 9].map((p) => draws(4, p))).toEqual([false, false, true, true, false, false]);
    expect([3, 4, 7, 8].map((p) => draws(5, p))).toEqual([false, true, true, false]);
    expect([5, 6, 7, 8].map((p) => draws(6, p))).toEqual([false, true, true, false]);
    expect(draws(7, 6)).toBe(false);
    expect(bankerDraws(5, null)).toBe(true);
    expect(bankerDraws(6, null)).toBe(false);
  });

  it('every real coup follows the rules and has 4–6 cards', () => {
    const shoe = newShoe(createRng(9));
    for (let i = 0; i < 60; i++) {
      const coup = dealCoup(() => shoe.pop()!);
      const n = coup.player.length + coup.banker.length;
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(6);
      expect(coup.order).toHaveLength(n);
    }
  });
});

describe('baccarat payouts', () => {
  it('player 1:1, banker less 5%, tie 8:1, push on a tie', () => {
    expect(payout('player', 'player')).toBe(20);
    expect(payout('banker', 'banker')).toBe(19);
    expect(payout('tie', 'tie')).toBe(160);
    expect(payout('player', 'banker')).toBe(-20);
    expect(payout('tie', 'player')).toBe(-20);
    expect(payout('player', 'tie')).toBe(0);
    expect(payout('banker', 'tie')).toBe(0);
  });
});

describe('road stats', () => {
  it('counts results and finds the current streak through ties', () => {
    const s = roadStats(['player', 'banker', 'banker', 'tie', 'banker']);
    expect(s.counts).toEqual({ player: 1, banker: 3, tie: 1 });
    expect(s.streak).toEqual({ side: 'banker', length: 3 });
    expect(roadStats([]).streak).toBeNull();
    expect(roadStats(['tie', 'tie']).streak).toBeNull();
  });
});
