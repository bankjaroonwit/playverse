import type { GameResult, ZoneRect } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';

/**
 * Rules shared by the same-screen "last one standing" games (Stage 4 physics batch).
 * Pure and unit-tested; the imperative shell lives in ArenaShell.ts.
 */

/**
 * One button per player along the short edges of a landscape phone, facing the player
 * holding that side. Solo: the whole screen is the button.
 */
export function edgeButtons(count: number, width = 0.2): ZoneRect[] {
  const w = width;
  if (count === 1) return [{ index: 0, x: 0, y: 0, w: 1, h: 1, rotate: 0 }];
  if (count === 2)
    return [
      { index: 0, x: 0, y: 0, w, h: 1, rotate: 90 },
      { index: 1, x: 1 - w, y: 0, w, h: 1, rotate: 270 },
    ];
  const all: ZoneRect[] = [
    { index: 0, x: 0, y: 0.5, w, h: 0.5, rotate: 90 },
    { index: 1, x: 1 - w, y: 0, w, h: 0.5, rotate: 270 },
    { index: 2, x: 0, y: 0, w, h: 0.5, rotate: 90 },
    { index: 3, x: 1 - w, y: 0.5, w, h: 0.5, rotate: 270 },
  ];
  return all.slice(0, count);
}

/** A round ends when at most one player is left. */
export function roundOutcome(alive: readonly string[]): { over: boolean; winner: string | null } {
  if (alive.length > 1) return { over: false, winner: null };
  return { over: true, winner: alive[0] ?? null };
}

export function matchOver(wins: Readonly<Record<string, number>>, target: number): boolean {
  return Object.values(wins).some((w) => w >= target);
}

export function versusResult(
  wins: Readonly<Record<string, number>>,
  stats?: Record<string, number>,
): GameResult {
  return { ...resultFromScores({ ...wins }, { scoreUnit: 'points' }), ...(stats ? { stats } : {}) };
}

export function soloResult(playerId: string, score: number, stats?: Record<string, number>): GameResult {
  return {
    ...resultFromScores({ [playerId]: Math.max(0, Math.round(score)) }, { scoreUnit: 'points' }),
    ...(stats ? { stats } : {}),
  };
}

/** Survival score for solo runs: 10 points per second plus bonus pickups. */
export function survivalScore(elapsedMs: number, bonus: number): number {
  return Math.floor(elapsedMs / 100) + bonus;
}
