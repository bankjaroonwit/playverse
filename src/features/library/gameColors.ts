import type { GameManifest } from '@/core/game/contract';
import { CATEGORY_STYLE } from '@/ui';

/**
 * Each game's own cover colour, so games are told apart at a glance (light enough that
 * the ink-outlined cover art stays readable on it).
 */
const COVER: Record<string, string> = {
  'reaction-rush': '#93c5fd',
  'quiz-mayhem': '#fcd34d',
  'physics-chaos': '#fdba74',
  'draw-guess': '#a5b4fc',
  'hot-potato': '#fda4af',
  'bluff-it': '#c4b5fd',
  'memory-flip': '#86efac',
  'one-wrong-choice': '#fde68a',
  'aim-panic': '#67e8f9',
  'dodge-master': '#bef264',
  'perfect-stack': '#f9a8d4',
  'obstacle-panic': '#7dd3fc',
  'number-mayhem': '#5eead4',
  'word-scramble': '#f0abfc',
  'logic-trap': '#d8b4fe',
  clickageddon: '#fde047',
  'falling-floor': '#fca5a5',
  'random-disaster': '#ffb38a',
  'unstable-tower': '#99f6e4',
  'rage-quit': '#ff9e9e',
  'ohana-cards': '#6ee7b7',
  'song-snap': '#a5f3fc',
  'lyric-guess': '#c7d2fe',
  'pok-deng': '#fdba74',
  baccarat: '#93c5fd',
  'word-search': '#d9f99d',
  'forehead-guess': '#fbcfe8',
  'revolver-roulette': '#fed7aa',
  'word-crack': '#bbf7d0',
  'flag-planet': '#c4b5fd',
  'four-colors': '#fecaca',
  'x-o': '#bae6fd',
  makhos: '#fde68a',
  'cctv-count': '#a7f3d0',
  'weigh-it': '#fed7aa',
  'fair-slice': '#fbcfe8',
  chess: '#e9d5ff',
  poker: '#bbf7d0',
  'hide-seek': '#c7d2fe',
  'true-or-fake': '#bbf7d0',
  'flash-number': '#fde68a',
  'mix-right': '#fbcfe8',
  'ball-clash': '#c7d2fe',
  minesweeper: '#ddd6fe',
  'air-hockey': '#a5f3fc',
  'mini-golf': '#86efac',
  'eight-ball': '#4ade80',
  'snakes-ladders': '#fcd34d',
  'thai-tycoon': '#fca5a5',
  'on-the-dot': '#7dd3fc',
  'missing-piece': '#f0abfc',
  'mystery-auction': '#fdba74',
  'fast-cashier': '#86efac',
  'chicken-cross': '#bef264',
  blackjack: '#6ee7b7',
  'snake-turf': '#d9f99d',
};

export function coverColor(game: Pick<GameManifest, 'id' | 'category'>): string {
  return COVER[game.id] ?? `${CATEGORY_STYLE[game.category].hex}66`;
}
