/**
 * Design tokens that code needs at runtime (CSS holds the rest: src/styles/index.css).
 * Player colours are always paired with a shape so colour is never the only cue.
 */
export type PlayerShape =
  'circle' | 'triangle' | 'square' | 'diamond' | 'star' | 'heart' | 'pentagon' | 'cross';

export interface PlayerColor {
  id: `p${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
  hex: string;
  /** Text colour that passes contrast on top of `hex`. */
  onHex: string;
  shape: PlayerShape;
}

export const PLAYER_COLORS: readonly PlayerColor[] = [
  { id: 'p1', hex: '#ff4d6d', onHex: '#231942', shape: 'circle' },
  { id: 'p2', hex: '#3d7bff', onHex: '#ffffff', shape: 'triangle' },
  { id: 'p3', hex: '#ffb703', onHex: '#231942', shape: 'square' },
  { id: 'p4', hex: '#22c58b', onHex: '#231942', shape: 'diamond' },
  { id: 'p5', hex: '#9b5de5', onHex: '#ffffff', shape: 'star' },
  { id: 'p6', hex: '#ff7f11', onHex: '#231942', shape: 'heart' },
  { id: 'p7', hex: '#00b4d8', onHex: '#231942', shape: 'pentagon' },
  { id: 'p8', hex: '#e75fb0', onHex: '#231942', shape: 'cross' },
];

export const CATEGORY_STYLE = {
  chaos: { hex: '#ff6b3d', emoji: '💥' },
  party: { hex: '#ff4d8d', emoji: '🎉' },
  skill: { hex: '#3d7bff', emoji: '⚡' },
  brain: { hex: '#8b5cf6', emoji: '🧠' },
  weird: { hex: '#12b886', emoji: '🌀' },
  cards: { hex: '#e03131', emoji: '🃏' },
  music: { hex: '#0ca678', emoji: '🎵' },
} as const;
