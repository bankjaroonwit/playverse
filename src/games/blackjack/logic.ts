import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';
import { buildDeck, rankValue, type Card } from '../_shared/cards';

/** Blackjack rules, for points only. Pure: the screen owns the shoe and the timing. */
export interface BjCard extends Card {
  /** A joker: any value from 1 to 11. */
  wild?: true;
}
export const DECKS = 6;
export const JOKERS = 12;
/** Enough for 8 players and the dealer even in a card-hungry round. */
export const RESHUFFLE_AT = 100;
export const STAKES = [10, 20, 50] as const;
export const LIMITS = [21, 23, 24, 25, 26, 27] as const;
export const RUSH_S = 6;

export function newShoe(rng: SeededRng, jokers: boolean): BjCard[] {
  const cards: BjCard[] = Array.from({ length: DECKS }, () => buildDeck(rng)).flat();
  if (jokers) for (let i = 0; i < JOKERS; i++) cards.push({ rank: 'A', suit: '♠', wild: true });
  return rng.shuffle(cards);
}

/** Face cards are 10; an ace starts at 1 and `total` raises it. */
export const cardValue = (c: Card) => Math.min(10, rankValue(c.rank));

/** Best total not over the limit, or the lowest one when bust. `soft` = an ace counts 11. */
export function total(cards: readonly BjCard[], limit = 21): { value: number; soft: boolean } {
  const wilds = cards.filter((c) => c.wild).length;
  let value = cards.reduce((s, c) => s + (c.wild ? 1 : cardValue(c)), 0);
  let soft = false;
  for (const c of cards)
    if (!c.wild && c.rank === 'A' && value + 10 <= limit) {
      value += 10;
      soft = true;
    }
  // Jokers then fill whatever is left, up to 10 more each.
  return { value: Math.max(value, Math.min(limit, value + wilds * 10)), soft };
}

export const isBust = (cards: readonly BjCard[], limit = 21) => total(cards, limit).value > limit;

/** An ace and a ten-card (a joker can be either): the best hand whatever the limit. */
export function isNatural(cards: readonly BjCard[]): boolean {
  if (cards.length !== 2) return false;
  const [a, b] = cards as [BjCard, BjCard];
  const ace = (c: BjCard) => !!c.wild || c.rank === 'A';
  const ten = (c: BjCard) => !!c.wild || cardValue(c) === 10;
  return (ace(a) && ten(b)) || (ace(b) && ten(a));
}

export interface Hand {
  cards: BjCard[];
  bet: number;
  doubled: boolean;
  /** Came from a split: 21 in two cards is then an ordinary 21. */
  split: boolean;
  done: boolean;
}
export interface Table {
  /** One or (after a split) two hands per player, in playing order. */
  seats: Hand[][];
  dealer: BjCard[];
  limit: number;
}
export type Draw = () => BjCard;

const settled = (h: Hand, limit: number): Hand => ({
  ...h,
  done: h.done || total(h.cards, limit).value >= limit || (!h.split && isNatural(h.cards)),
});

/** Two cards each, one round at a time, the dealer last. */
export function deal(draw: Draw, bets: readonly number[], limit = 21): Table {
  const first = bets.map(() => draw());
  const up = draw();
  const seats = bets.map((bet, i) => [
    settled({ cards: [first[i]!, draw()], bet, doubled: false, split: false, done: false }, limit),
  ]);
  return { seats, dealer: [up, draw()], limit };
}

export interface Turn {
  seat: number;
  hand: number;
}
/** The first hand still to be played. */
export function nextTurn(t: Table): Turn | null {
  for (let seat = 0; seat < t.seats.length; seat++)
    for (let hand = 0; hand < t.seats[seat]!.length; hand++)
      if (!t.seats[seat]![hand]!.done) return { seat, hand };
  return null;
}

export type Move = 'hit' | 'stand' | 'double' | 'split';

export function canMove(t: Table, { seat, hand }: Turn, move: Move): boolean {
  const h = t.seats[seat]?.[hand];
  if (!h || h.done) return false;
  if (move === 'double') return h.cards.length === 2;
  if (move === 'split') {
    const [a, b] = h.cards;
    return (
      h.cards.length === 2 &&
      t.seats[seat]!.length === 1 &&
      !a!.wild &&
      !b!.wild &&
      cardValue(a!) === cardValue(b!)
    );
  }
  return true;
}

export function play(t: Table, turn: Turn, move: Move, draw: Draw): Table {
  if (!canMove(t, turn, move)) return t;
  const h = t.seats[turn.seat]![turn.hand]!;
  let next: Hand[];
  if (move === 'split') {
    // Split aces get one card each and stop there.
    const aces = h.cards[0]!.rank === 'A';
    next = h.cards.map((c) =>
      settled({ cards: [c, draw()], bet: h.bet, doubled: false, split: true, done: aces }, t.limit),
    );
  } else if (move === 'stand') next = [{ ...h, done: true }];
  else {
    const doubled = move === 'double';
    next = [
      settled(
        {
          ...h,
          cards: [...h.cards, draw()],
          bet: doubled ? h.bet * 2 : h.bet,
          doubled,
          done: doubled,
        },
        t.limit,
      ),
    ];
  }
  return {
    ...t,
    seats: t.seats.map((s, i) => (i === turn.seat ? s.flatMap((x, k) => (k === turn.hand ? next : [x])) : s)),
  };
}

/** The dealer draws to 17 (4 under the limit), and only if someone is left to beat. */
export function dealerDraws(t: Table): boolean {
  if (isNatural(t.dealer)) return false;
  const alive = t.seats.flat().some((h) => !isBust(h.cards, t.limit) && (h.split || !isNatural(h.cards)));
  return alive && total(t.dealer, t.limit).value < t.limit - 4;
}

export type Outcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

export function settle(h: Hand, t: Table): { outcome: Outcome; gain: number } {
  if (isBust(h.cards, t.limit)) return { outcome: 'bust', gain: -h.bet };
  const mine = !h.split && isNatural(h.cards);
  const theirs = isNatural(t.dealer);
  if (mine && theirs) return { outcome: 'push', gain: 0 };
  if (mine) return { outcome: 'blackjack', gain: h.bet * 1.5 };
  if (theirs) return { outcome: 'lose', gain: -h.bet };
  const a = total(h.cards, t.limit).value;
  const b = total(t.dealer, t.limit).value;
  if (b > t.limit || a > b) return { outcome: 'win', gain: h.bet };
  return a === b ? { outcome: 'push', gain: 0 } : { outcome: 'lose', gain: -h.bet };
}

export function buildResult(totals: Readonly<Record<string, number>>, blackjacks: number): GameResult {
  return resultFromScores({ ...totals }, { scoreUnit: 'points', stats: { blackjacks } });
}
