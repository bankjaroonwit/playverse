import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';
import { RANKS, SUITS, rankValue, type Card } from '../_shared/cards';

/**
 * Pok Deng rules (pure, unit-tested). See README.md.
 * Everyone plays against the dealer. Two cards each; the score is the last digit of the
 * sum (A = 1, 10/J/Q/K = 0). 8 or 9 on two cards is "pok" and wins at once. Others may
 * draw one more card. Matching suits or a pair pay double ("deng"); special three-card
 * hands pay more. Points only — no money.
 */
export const BET = 10;

/** Fresh shuffled 52-card deck for one deal. */
export function newDeck(rng: SeededRng): Card[] {
  return rng.shuffle(SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit }))));
}

/** A = 1 … 9 = 9, 10/J/Q/K = 0. */
export function cardPoints(card: Card): number {
  const v = rankValue(card.rank);
  return v >= 10 ? 0 : v;
}

export function handPoints(cards: readonly Card[]): number {
  return cards.reduce((sum, c) => sum + cardPoints(c), 0) % 10;
}

export type HandKind = 'pok' | 'tong' | 'straightFlush' | 'straight' | 'sian' | 'points';

export interface Hand {
  kind: HandKind;
  points: number;
  /** Payout multiplier when this hand wins. */
  deng: number;
  /** Comparison: higher tier wins, then higher sub. */
  tier: number;
  sub: number;
}

const TIER: Record<HandKind, number> = { pok: 5, tong: 4, straightFlush: 3, straight: 2, sian: 1, points: 0 };
const isFace = (c: Card) => c.rank === 'J' || c.rank === 'Q' || c.rank === 'K';

/** Highest card of a straight (A-2-3 → 3, Q-K-A → 14), or null if not a straight. */
export function straightHigh(cards: readonly Card[]): number | null {
  if (cards.length !== 3) return null;
  const v = cards.map((c) => rankValue(c.rank)).sort((a, b) => a - b);
  const run = (x: number[]) => x[1] === x[0]! + 1 && x[2] === x[1]! + 1;
  if (run(v)) return v[2]!;
  // Ace high: Q-K-A.
  if (v[0] === 1 && run([v[1]!, v[2]!, 14])) return 14;
  return null;
}

export function evaluate(cards: readonly Card[]): Hand {
  const points = handPoints(cards);
  const hand = (kind: HandKind, deng: number, sub = points): Hand => ({
    kind,
    points,
    deng,
    tier: TIER[kind],
    sub,
  });
  if (cards.length === 2) {
    const [a, b] = cards as [Card, Card];
    const deng = a.suit === b.suit || a.rank === b.rank ? 2 : 1;
    return points >= 8 ? hand('pok', deng) : hand('points', deng);
  }
  const sameSuit = cards.every((c) => c.suit === cards[0]!.suit);
  if (cards.every((c) => c.rank === cards[0]!.rank)) return hand('tong', 5, rankValue(cards[0]!.rank));
  const high = straightHigh(cards);
  if (high !== null) return sameSuit ? hand('straightFlush', 5, high) : hand('straight', 3, high);
  if (cards.every(isFace)) return hand('sian', 3, 0);
  return hand('points', sameSuit ? 3 : 1);
}

/** 1 when `a` beats `b`, -1 when it loses, 0 for a tie. */
export function compare(a: Hand, b: Hand): 1 | -1 | 0 {
  if (a.tier !== b.tier) return a.tier > b.tier ? 1 : -1;
  if (a.sub !== b.sub) return a.sub > b.sub ? 1 : -1;
  return 0;
}

/** Points the player wins (+) or loses (−) against the dealer. */
export function settle(player: Hand, dealer: Hand, bet = BET): number {
  const r = compare(player, dealer);
  if (r === 0) return 0;
  return r > 0 ? bet * player.deng : -bet * dealer.deng;
}

/** A hand of two may draw a third card unless it is pok. */
export const canDraw = (cards: readonly Card[]) => cards.length === 2 && evaluate(cards).kind !== 'pok';

/** The app as dealer: always draws on 0–3, half the time on 4, stands on 5+. */
export function botDealerDraws(cards: readonly Card[], rng: SeededRng): boolean {
  if (!canDraw(cards)) return false;
  const p = handPoints(cards);
  return p <= 3 || (p === 4 && rng.chance(0.5));
}

/** With a rotating dealer every player deals equally often, so round the count up. */
export function totalRounds(rounds: number, players: number, rotate: boolean): number {
  if (!rotate) return rounds;
  return Math.ceil(rounds / players) * players;
}

/** Player seat dealing this round, or null when the app deals. */
export function dealerSeat(round: number, players: number, rotate: boolean): number | null {
  return rotate ? round % players : null;
}

/**
 * One round's payouts. `hands` holds every hand, the dealer's under `dealerId`
 * (the app dealer uses an id that is not a player). The dealer gets the opposite of
 * what the players win.
 */
export function roundPayouts(
  hands: Readonly<Record<string, readonly Card[]>>,
  dealerId: string,
  bet = BET,
): Record<string, number> {
  const dealer = evaluate(hands[dealerId]!);
  const out: Record<string, number> = { [dealerId]: 0 };
  for (const [id, cards] of Object.entries(hands)) {
    if (id === dealerId) continue;
    const v = settle(evaluate(cards), dealer, bet);
    out[id] = v;
    out[dealerId]! -= v;
  }
  return out;
}

export function buildResult(totals: Readonly<Record<string, number>>): GameResult {
  return resultFromScores({ ...totals }, { scoreUnit: 'points' });
}
