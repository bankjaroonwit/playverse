import type { SeededRng } from '@/core/services';

/**
 * Obstacle Panic rules (pure, unit-tested). See README.md.
 * An auto-runner: JUMP over low things, DUCK under high things, grab coins. Every few
 * seconds a PANIC event changes the rules for a moment (controls swap, lights out, turbo).
 * World units are fractions of the screen HEIGHT for both axes; the ground is at y = GROUND.
 */
export const GROUND = 0.78;
export const PLAYER_X = 0.35;
export const PLAYER_W = 0.08;
export const STAND_H = 0.15;
export const DUCK_H = 0.075;
export const JUMP_V = 1.65;
export const GRAVITY = 4.6;
export const COIN_POINTS = 10;
export const HIT_GRACE_MS = 1100;
/** At least this much track (in height units) is always visible, so portrait screens see ahead too. */
export const MIN_VIEW = 1.6;

/**
 * Pixels per world unit and the vertical offset that keeps the ground ~66% down the screen.
 * Landscape: one unit = the screen height. Portrait: shrink the world so MIN_VIEW fits across.
 */
export function viewScale(w: number, h: number): { U: number; offY: number } {
  const U = Math.min(h, w / MIN_VIEW);
  return { U, offY: Math.max(0, h * 0.66 - GROUND * U) };
}

/** Seconds of warning before an obstacle spawned at the right edge reaches the runner. */
export function warningSeconds(w: number, h: number, speed: number): number {
  const { U } = viewScale(w, h);
  return (w / U + 0.1 - PLAYER_X - PLAYER_W) / speed;
}

export type ObstacleKind = 'crate' | 'spikes' | 'bar' | 'bird' | 'coin';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Obstacle extends Box {
  kind: ObstacleKind;
}

/** Shapes, top-left anchored. High things leave a gap you can only duck under. */
export function makeObstacle(kind: ObstacleKind, x: number): Obstacle {
  switch (kind) {
    case 'crate':
      return { kind, x, y: GROUND - 0.1, w: 0.1, h: 0.1 };
    case 'spikes':
      return { kind, x, y: GROUND - 0.065, w: 0.2, h: 0.065 };
    case 'bar':
      return { kind, x, y: GROUND - STAND_H - 0.06, w: 0.24, h: 0.06 + STAND_H - DUCK_H - 0.03 };
    case 'bird':
      return { kind, x, y: GROUND - STAND_H - 0.03, w: 0.1, h: 0.08 };
    case 'coin':
      return { kind, x, y: GROUND - 0.3, w: 0.06, h: 0.06 };
  }
}

export function rollObstacle(rng: SeededRng, elapsedMs: number): ObstacleKind {
  const pool: ObstacleKind[] = ['crate', 'crate', 'bar', 'coin'];
  if (elapsedMs > 8_000) pool.push('spikes', 'bird');
  if (elapsedMs > 20_000) pool.push('bar', 'spikes');
  return rng.pick(pool);
}

/** Run speed in heights per second. */
export function runSpeed(elapsedMs: number, turbo: boolean): number {
  return Math.min(2.1, 0.85 + elapsedMs / 45_000) * (turbo ? 1.4 : 1);
}

/** Seconds until the next obstacle. */
export function obstacleGap(rng: SeededRng, elapsedMs: number): number {
  const base = Math.max(0.62, 1.45 - elapsedMs / 60_000);
  return base * rng.range(0.85, 1.35);
}

export function playerBox(y: number, ducking: boolean): Box {
  const h = ducking ? DUCK_H : STAND_H;
  return { x: PLAYER_X, y: y - h, w: PLAYER_W, h };
}

export function overlaps(a: Box, b: Box, pad = 0.012): boolean {
  return a.x + pad < b.x + b.w && b.x + pad < a.x + a.w && a.y + pad < b.y + b.h && b.y + pad < a.y + a.h;
}

/** One physics step of the jump arc. `y` is the feet position. */
export function stepJump(y: number, vy: number, sec: number): { y: number; vy: number; grounded: boolean } {
  let nv = vy + GRAVITY * sec;
  let ny = y + nv * sec;
  if (ny >= GROUND) {
    ny = GROUND;
    nv = 0;
  }
  return { y: ny, vy: nv, grounded: ny >= GROUND };
}

export type PanicEvent = 'swap' | 'dark' | 'turbo';
export const PANIC_EVENTS: readonly PanicEvent[] = ['swap', 'dark', 'turbo'];
export const PANIC_MS = 6000;

/** Seconds between panic events (twice as often with the chaos modifier). */
export function panicGap(rng: SeededRng, chaos: boolean): number {
  return rng.range(9, 14) * (chaos ? 0.5 : 1);
}

/** Which control a tap on the left/right half triggers (swapped during a "swap" event). */
export function controlFor(side: 'left' | 'right', swapped: boolean): 'jump' | 'duck' {
  const jumpSide = swapped ? 'right' : 'left';
  return side === jumpSide ? 'jump' : 'duck';
}

/** Distance in metres (10 m per height unit run) plus coins. */
export function runScore(distance: number, coins: number): number {
  return Math.floor(distance * 10) + coins * COIN_POINTS;
}
