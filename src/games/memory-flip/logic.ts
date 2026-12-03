import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Memory Flip rules (pure, unit-tested). See README.md.
 * Classic pairs: flip two cards; a match scores and you go again, a miss passes the turn.
 */
export type BoardSize = 'small' | 'medium' | 'large';

/** [rows, cols] in portrait; landscape swaps them. */
export const BOARD: Record<BoardSize, [number, number]> = {
  small: [4, 4],
  medium: [5, 4],
  large: [6, 5],
};

export const THEMES: Record<string, string[]> = {
  animals: [
    '🐶',
    '🐱',
    '🐭',
    '🐰',
    '🦊',
    '🐻',
    '🐼',
    '🐨',
    '🐯',
    '🦁',
    '🐮',
    '🐷',
    '🐸',
    '🐵',
    '🐔',
    '🐧',
    '🦄',
    '🐙',
  ],
  food: [
    '🍎',
    '🍌',
    '🍉',
    '🍇',
    '🍓',
    '🍍',
    '🥭',
    '🍕',
    '🍔',
    '🍟',
    '🌭',
    '🍩',
    '🍪',
    '🍰',
    '🍦',
    '🍣',
    '🥨',
    '🌮',
  ],
  space: [
    '🚀',
    '🛸',
    '🌍',
    '🌙',
    '⭐',
    '☄️',
    '🪐',
    '👽',
    '🌞',
    '🌈',
    '⚡',
    '❄️',
    '🔥',
    '🌊',
    '🌋',
    '🌪️',
    '🌟',
    '🌑',
  ],
  sports: [
    '⚽',
    '🏀',
    '🏈',
    '⚾',
    '🎾',
    '🏐',
    '🏓',
    '🏸',
    '🥊',
    '🎳',
    '⛳',
    '🏹',
    '🛹',
    '🚴',
    '🏊',
    '🎯',
    '🥇',
    '🏆',
  ],
};
export const BOMB = '💣';

export interface Card {
  id: number;
  face: string;
  matched: boolean;
}

/**
 * Shuffle pairs for a rows×cols board. With `bomb`, one pair is a bomb pair
 * (matching it costs points instead of scoring).
 */
export function dealBoard(rng: SeededRng, size: BoardSize, theme: string, bomb: boolean): Card[] {
  const [r, c] = BOARD[size];
  const pairs = (r * c) / 2;
  const faces = rng.shuffle(THEMES[theme] ?? THEMES.animals!).slice(0, bomb ? pairs - 1 : pairs);
  if (bomb) faces.push(BOMB);
  return rng.shuffle([...faces, ...faces]).map((face, id) => ({ id, face, matched: false }));
}

export const MATCH_POINTS = 100;
export const STREAK_BONUS = 50;
export const BOMB_PENALTY = -100;
export const MISS_PENALTY_SOLO = -10;

/** Points for a match; each extra match in the same turn adds a streak bonus. */
export function matchPoints(face: string, streak: number): number {
  if (face === BOMB) return BOMB_PENALTY;
  return MATCH_POINTS + STREAK_BONUS * Math.max(0, streak - 1);
}

/** Shuffle only the unmatched cards' positions (the "shuffle" modifier). */
export function shuffleUnmatched(rng: SeededRng, cards: readonly Card[]): Card[] {
  const slots = cards.map((c, i) => (c.matched ? -1 : i)).filter((i) => i >= 0);
  const moved = rng.shuffle(slots.map((i) => cards[i]!));
  const out = [...cards];
  slots.forEach((slot, k) => (out[slot] = moved[k]!));
  return out;
}

export function allMatched(cards: readonly Card[]): boolean {
  return cards.every((c) => c.matched || c.face === BOMB);
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  stats: { bestStreak: number; misses: number },
): GameResult {
  const floor = Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.max(0, v)]));
  return { ...resultFromScores(floor, { scoreUnit: 'points' }), stats };
}
