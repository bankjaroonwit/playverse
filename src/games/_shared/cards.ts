import type { SeededRng } from '@/core/services';

/** A standard 52-card deck, shared by the card games. */
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];
export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export type Suit = (typeof SUITS)[number];

export interface Card {
  rank: Rank;
  suit: Suit;
}

/** A = 1 … K = 13. */
export function rankValue(rank: Rank): number {
  return RANKS.indexOf(rank) + 1;
}

export function isRed(card: Card): boolean {
  return card.suit === '♥' || card.suit === '♦';
}

/** Full 52-card deck shuffled; `size` < 52 keeps a random part of it (short games). */
export function buildDeck(rng: SeededRng, size = 52): Card[] {
  const all = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
  return rng.shuffle(all).slice(0, Math.max(1, Math.min(52, size)));
}
