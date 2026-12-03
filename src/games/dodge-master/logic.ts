import type { SeededRng } from '@/core/services';

/**
 * Dodge Master rules (pure, unit-tested). See README.md.
 * Steer along the bottom with your finger; rocks fall from the sky. Survive, grab stars,
 * and the sky gets busier every second. Coordinates: x as a fraction of the width,
 * y as a fraction of the height; radii as a fraction of the width.
 */
export type FallKind = 'rock' | 'star' | 'heart' | 'wall';

export interface Faller {
  kind: FallKind;
  x: number;
  y: number;
  r: number;
  /** Fraction of the height per second. */
  speed: number;
  /** For walls: the gap's centre and half-width (fraction of the width). */
  gap?: { x: number; half: number };
}

export const PLAYER_Y = 0.86;
export const PLAYER_R = 0.045;
export const STAR_POINTS = 50;
export const MAX_LIVES = 3;
export const HIT_GRACE_MS = 1000;

export function fallSpeed(elapsedMs: number): number {
  return Math.min(1.15, 0.38 + elapsedMs / 60_000);
}

export function spawnGap(elapsedMs: number): number {
  return Math.round(Math.max(170, 620 - elapsedMs / 110));
}

export function spawn(rng: SeededRng, elapsedMs: number, giant: boolean): Faller {
  const speed = fallSpeed(elapsedMs) * rng.range(0.85, 1.2);
  const roll = rng.next();
  // A wall with one gap every so often once you've survived 15 s.
  if (elapsedMs > 15_000 && roll < 0.08) {
    return {
      kind: 'wall',
      x: 0.5,
      y: -0.05,
      r: 0.03,
      speed: speed * 0.8,
      gap: { x: rng.range(0.2, 0.8), half: 0.13 },
    };
  }
  if (roll < 0.2) return { kind: 'star', x: rng.range(0.08, 0.92), y: -0.05, r: 0.035, speed };
  if (roll < 0.225) return { kind: 'heart', x: rng.range(0.1, 0.9), y: -0.05, r: 0.035, speed: speed * 0.9 };
  const r = rng.range(0.035, 0.07) * (giant ? 1.6 : 1);
  return { kind: 'rock', x: rng.range(0.05, 0.95), y: -0.05, r, speed };
}

/**
 * Overlap test in pixels. Walls hit unless the player is inside the gap.
 */
export function touches(f: Faller, px: number, w: number, h: number): boolean {
  const pr = PLAYER_R * w;
  const py = PLAYER_Y * h;
  const fy = f.y * h;
  if (f.kind === 'wall') {
    const half = (f.r * w) / 2;
    if (Math.abs(fy - py) > pr + half) return false;
    return Math.abs(px - f.gap!.x * w) > f.gap!.half * w - pr * 0.6;
  }
  const d = Math.hypot(f.x * w - px, fy - py);
  return d < (f.r + PLAYER_R) * w * 0.85;
}

/** Ten points per second survived plus stars. */
export function runScore(elapsedMs: number, stars: number): number {
  return Math.floor(elapsedMs / 100) + stars * STAR_POINTS;
}

/** Move toward the finger at a capped speed (fraction of width per second). */
export function steer(x: number, target: number, sec: number, maxSpeed = 2.4): number {
  const d = target - x;
  const step = maxSpeed * sec;
  return Math.abs(d) <= step ? target : x + Math.sign(d) * step;
}
