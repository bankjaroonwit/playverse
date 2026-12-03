import type { SeededRng } from '@/core/services';

/**
 * Random Disaster rules (pure, unit-tested). See README.md.
 * Little runners walk back and forth on an island; one button = jump. Every few seconds a
 * random disaster changes the rules: meteor shower, lava floor, hurricane wind,
 * earthquake, low gravity. Fall into the sea (or touch lava) and you're out.
 * World units: width 16 × height 9, y pointing UP (Planck convention).
 */
export const WORLD_W = 16;
export const WORLD_H = 9;
export const GROUND_TOP = 1;
export const GROUND_LEFT = 1.5;
export const GROUND_RIGHT = 14.5;
export const PLATFORMS = [
  { x: 4, y: 3, hw: 1.6, hh: 0.2 },
  { x: 12, y: 3, hw: 1.6, hh: 0.2 },
  { x: 8, y: 5, hw: 1.9, hh: 0.2 },
];
export const RUN_SPEED = 3.2;
export const JUMP_V = 11;
export const GRAVITY = -20;

export type Disaster = 'meteor' | 'lava' | 'wind' | 'quake' | 'lowgrav';
export const DISASTERS: readonly Disaster[] = ['meteor', 'lava', 'wind', 'quake', 'lowgrav'];
export const WARN_MS = 1300;
export const DISASTER_MS = 6000;

/** Pick the next disaster, never the same one twice in a row. */
export function nextDisaster(rng: SeededRng, last: Disaster | null): Disaster {
  return rng.pick(DISASTERS.filter((d) => d !== last));
}

/** Calm time between disasters (shorter with the chaos modifier and as rounds go on). */
export function calmGap(rng: SeededRng, elapsedMs: number, chaos: boolean): number {
  const base = Math.max(2500, 5500 - elapsedMs / 30);
  return rng.range(base, base + 2000) * (chaos ? 0.5 : 1);
}

/**
 * Runners turn around before walking off the island's edge on their own (only shoves,
 * wind and meteors push them into the sea).
 */
export function walkDir(x: number, dir: 1 | -1, onGround: boolean, radius: number): 1 | -1 {
  if (!onGround) return dir;
  if (dir < 0 && x - radius < GROUND_LEFT + 0.25) return 1;
  if (dir > 0 && x + radius > GROUND_RIGHT - 0.25) return -1;
  return dir;
}

/** Out of the round: fell into the sea, flew off the sides, or touched lava. */
export function isOut(x: number, y: number, touchingGround: boolean, lava: boolean): boolean {
  if (y < -1 || x < -2 || x > WORLD_W + 2) return true;
  return lava && touchingGround;
}

/** Highest point of a jump with the given gravity. */
export function jumpHeight(g: number, v = JUMP_V): number {
  return (v * v) / (2 * Math.abs(g));
}

export function gravityFor(disaster: Disaster | null, lowAlways: boolean): number {
  return disaster === 'lowgrav' || lowAlways ? GRAVITY * 0.35 : GRAVITY;
}
