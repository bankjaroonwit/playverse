import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';
import { RANKS, SUITS, rankValue, type Card } from '../_shared/cards';

/**
 * Baccarat (punto banco) rules, pure and unit-tested. See README.md.
 * The app deals both hands by the fixed drawing rules; players only pick a side.
 * Points only — no money.
 */
export type Side = 'player' | 'banker' | 'tie';
export const SIDES: readonly Side[] = ['player', 'banker', 'tie'];

/** Stake per round. 20 keeps the banker's 5% commission a whole number (+19). */
export const STAKE = 20;
export const DECKS = 8;
/** Reshuffle when fewer cards than this remain (a round uses at most 6). */
export const RESHUFFLE_AT = 16;

/** A fresh shuffled shoe of `decks` decks. */
export function newShoe(rng: SeededRng, decks = DECKS): Card[] {
  const one = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
  return rng.shuffle(Array.from({ length: decks }, () => one).flat());
}

/** A = 1, 2–9 face value, 10/J/Q/K = 0. */
export function cardValue(card: Card): number {
  const v = rankValue(card.rank);
  return v >= 10 ? 0 : v;
}

export function total(cards: readonly Card[]): number {
  return cards.reduce((s, c) => s + cardValue(c), 0) % 10;
}

/** A two-card 8 or 9. */
export const isNatural = (cards: readonly Card[]) => cards.length === 2 && total(cards) >= 8;

/** Player draws on 0–5, stands on 6–7. */
export const playerDraws = (playerTotal: number) => playerTotal <= 5;

/**
 * Banker's third card. If the player stood, the banker draws on 0–5. Otherwise it
 * depends on the player's third card (the standard tableau).
 */
export function bankerDraws(bankerTotal: number, playerThird: Card | null): boolean {
  if (playerThird === null) return bankerTotal <= 5;
  const p = cardValue(playerThird);
  switch (bankerTotal) {
    case 0:
    case 1:
    case 2:
      return true;
    case 3:
      return p !== 8;
    case 4:
      return p >= 2 && p <= 7;
    case 5:
      return p >= 4 && p <= 7;
    case 6:
      return p === 6 || p === 7;
    default:
      return false;
  }
}

export interface Coup {
  player: Card[];
  banker: Card[];
  /** Deal order for the reveal: which hand each card went to. */
  order: ('player' | 'banker')[];
}

/** Deal one round from `draw` following the drawing rules. */
export function dealCoup(draw: () => Card): Coup {
  const player = [draw()];
  const banker = [draw()];
  player.push(draw());
  banker.push(draw());
  const order: Coup['order'] = ['player', 'banker', 'player', 'banker'];
  if (isNatural(player) || isNatural(banker)) return { player, banker, order };
  let third: Card | null = null;
  if (playerDraws(total(player))) {
    third = draw();
    player.push(third);
    order.push('player');
  }
  if (bankerDraws(total(banker), third)) {
    banker.push(draw());
    order.push('banker');
  }
  return { player, banker, order };
}

export function outcome(coup: Pick<Coup, 'player' | 'banker'>): Side {
  const p = total(coup.player);
  const b = total(coup.banker);
  return p === b ? 'tie' : p > b ? 'player' : 'banker';
}

/**
 * Points won (+) or lost (−) for a bet. Player pays 1:1, banker 1:1 less 5%
 * commission, tie 8:1. On a tie, player and banker bets are returned.
 */
export function payout(bet: Side, result: Side, stake = STAKE): number {
  if (bet === 'tie') return result === 'tie' ? stake * 8 : -stake;
  if (result === 'tie') return 0;
  if (bet !== result) return -stake;
  return bet === 'banker' ? Math.round(stake * 0.95) : stake;
}

export function buildResult(totals: Readonly<Record<string, number>>): GameResult {
  return resultFromScores({ ...totals }, { scoreUnit: 'points' });
}
