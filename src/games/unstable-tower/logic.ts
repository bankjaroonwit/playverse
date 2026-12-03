import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Unstable Tower rules (pure, unit-tested). See README.md.
 * A crane swings blocks over a small plinth; tap to drop. Real physics (Planck.js) decides
 * whether the tower holds. Solo: build as tall as you can with 3 lives. Pass & play:
 * one shared tower, take turns — whoever's block makes anything fall loses the round.
 * World units are metres, y pointing UP.
 */
export const WORLD_W = 10;
export const VIEW_H = 15;
export const PLINTH = { x: 5, y: 1, hw: 2.2, hh: 0.5 };
export const PLINTH_TOP = PLINTH.y + PLINTH.hh;
export const DROP_GAP = 4.2;
export const SETTLE_SPEED = 0.12;
export const SETTLE_MS = 700;
export const SETTLE_TIMEOUT_MS = 4500;

export type BlockKind = 'brick' | 'cube' | 'plank' | 'small' | 'pillar' | 'ball' | 'wedge';

export interface BlockSpec {
  kind: BlockKind;
  /** Half width / half height (boxes) or radius (ball). */
  hw: number;
  hh: number;
  color: string;
}

const CATALOG: Record<BlockKind, Omit<BlockSpec, 'kind'>> = {
  brick: { hw: 1, hh: 0.32, color: '#ff7a59' },
  cube: { hw: 0.6, hh: 0.6, color: '#5bc0f8' },
  plank: { hw: 1.5, hh: 0.2, color: '#c98b4a' },
  small: { hw: 0.42, hh: 0.42, color: '#9ad13a' },
  pillar: { hw: 0.28, hh: 0.85, color: '#c7a6ff' },
  ball: { hw: 0.5, hh: 0.5, color: '#ffc93c' },
  wedge: { hw: 0.8, hh: 0.5, color: '#ff7eb6' },
};

export function pickBlock(rng: SeededRng, wild: boolean, placed: number): BlockSpec {
  const pool: BlockKind[] = ['brick', 'brick', 'cube', 'plank', 'small'];
  if (placed >= 4) pool.push('pillar');
  if (wild) pool.push('ball', 'wedge', 'pillar');
  const kind = rng.pick(pool);
  return { kind, ...CATALOG[kind] };
}

/** Crane sways side to side; faster as the tower grows (and with the wild modifier). */
export function craneSpeed(placed: number, wild: boolean): number {
  return (0.9 + Math.min(1.1, placed * 0.05)) * (wild ? 1.35 : 1);
}

export function craneX(t: number, speed: number, range = 3.2): number {
  return WORLD_W / 2 + Math.sin(t * speed) * range;
}

/** A block counts as fallen once it drops well below the plinth top. */
export function isFallen(y: number): boolean {
  return y < PLINTH_TOP - 1.2;
}

/** Tower height above the plinth from the tops of standing blocks. */
export function towerHeight(tops: readonly number[]): number {
  return Math.max(0, ...tops.map((t) => t - PLINTH_TOP));
}

/** Solo score: tower height in centimetres. */
export function heightScore(height: number): number {
  return Math.round(height * 100);
}

/** Round over in pass & play: everyone except the one who toppled it scores 1. */
export function roundPoints(ids: readonly string[], loser: string): Record<string, number> {
  return Object.fromEntries(ids.map((id) => [id, id === loser ? 0 : 1]));
}

export function versusResult(totals: Readonly<Record<string, number>>, blocks: number): GameResult {
  return { ...resultFromScores({ ...totals }, { scoreUnit: 'points' }), stats: { blocks } };
}

export function soloResult(id: string, best: number, blocks: number): GameResult {
  return { ...resultFromScores({ [id]: heightScore(best) }, { scoreUnit: 'points' }), stats: { blocks } };
}

/** Where the next block hangs: a fixed gap above the current top. */
export function hangY(top: number): number {
  return Math.max(PLINTH_TOP, top) + DROP_GAP;
}

/** Camera bottom so the hanging block stays in view. */
export function cameraY(top: number): number {
  return Math.max(0, hangY(top) + 2.5 - VIEW_H);
}
