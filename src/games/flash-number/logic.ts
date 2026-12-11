import type { SeededRng } from '@/core/services';

/**
 * Flash Number rules (pure, unit-tested). See README.md.
 * A number flashes for a split second, then is covered; type what you saw.
 * Every right answer makes the next one faster, and every second one a digit longer.
 */
export type Speed = 'normal' | 'fast' | 'insane';
export const SPEEDS: Record<Speed, { startMs: number; minMs: number }> = {
  normal: { startMs: 700, minMs: 220 },
  fast: { startMs: 450, minMs: 140 },
  insane: { startMs: 260, minMs: 80 },
};
export const START_DIGITS = 3;
export const MAX_DIGITS = 12;
export const LIVES = 3;
/** Each right answer shortens the flash by this factor. */
export const SPEED_UP = 0.9;

export function digitsFor(level: number): number {
  return Math.min(MAX_DIGITS, START_DIGITS + Math.floor(level / 2));
}

export function flashMsFor(level: number, speed: Speed): number {
  const { startMs, minMs } = SPEEDS[speed] ?? SPEEDS.normal;
  return Math.max(minMs, Math.round(startMs * SPEED_UP ** level));
}

/** A random number with `digits` digits; never starts with 0. */
export function makeNumber(rng: SeededRng, digits: number): string {
  let s = String(rng.int(1, 9));
  for (let i = 1; i < digits; i++) s += String(rng.int(0, 9));
  return s;
}

/** Random digits the same length, shown as a mask in "noise" mode. */
export function noiseMask(rng: SeededRng, digits: number): string {
  return Array.from({ length: digits }, () => String(rng.int(0, 9))).join('');
}

/** Points for a right answer: 10 per digit. */
export function pointsFor(digits: number): number {
  return digits * 10;
}

/** How many digits are right, in place (shown on a miss). */
export function digitsRight(answer: string, guess: string): number {
  let n = 0;
  for (let i = 0; i < answer.length; i++) if (answer[i] === guess[i]) n++;
  return n;
}
