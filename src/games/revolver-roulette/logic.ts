import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Revolver Roulette rules (pure, unit-tested). See README.md.
 * A six-chamber cartoon revolver goes round the table. Each pull turns the cylinder one
 * chamber, so without a spin the odds get worse with every click. Whoever gets the BANG
 * is out of the round; the cylinder is reloaded and play goes on until one is left.
 */
export const CHAMBERS = 6;
/** Points for the last one standing in a round. */
export const WIN_POINTS = 3;
/** Points for each extra pull you dare to take on your own turn (and survive). */
export const DARE_POINTS = 1;

export interface Cylinder {
  /** Which chambers hold a bullet. */
  loaded: readonly boolean[];
  /** The chamber under the hammer. */
  pos: number;
  /** Empty chambers already clicked since the last spin (everyone saw them). */
  known: number;
}

/** A freshly loaded and spun cylinder. */
export function loadCylinder(rng: SeededRng, bullets: number): Cylinder {
  const n = Math.max(1, Math.min(CHAMBERS - 1, Math.floor(bullets)));
  const slots = rng.shuffle([...Array(CHAMBERS).keys()]).slice(0, n);
  const loaded = Array.from({ length: CHAMBERS }, (_, i) => slots.includes(i));
  return { loaded, pos: rng.int(0, CHAMBERS - 1), known: 0 };
}

/** Spin: the hammer lands on a random chamber, so the clicked ones count again. */
export function spin(rng: SeededRng, cyl: Cylinder): Cylinder {
  return { ...cyl, pos: rng.int(0, CHAMBERS - 1), known: 0 };
}

/** Pull the trigger: fire the chamber under the hammer, then turn one chamber on. */
export function pull(cyl: Cylinder): { fired: boolean; cyl: Cylinder } {
  const fired = cyl.loaded[cyl.pos] === true;
  return {
    fired,
    cyl: { ...cyl, pos: (cyl.pos + 1) % CHAMBERS, known: fired ? cyl.known : cyl.known + 1 },
  };
}

export function bulletCount(cyl: Cylinder): number {
  return cyl.loaded.filter(Boolean).length;
}

/**
 * What the players can work out about the next pull: bullets out of the chambers
 * nobody has seen click. Returned as a fraction so the screen can say "1 in 4".
 */
export function odds(cyl: Cylinder): { bullets: number; chambers: number; chance: number } {
  const bullets = bulletCount(cyl);
  const chambers = Math.max(bullets, CHAMBERS - cyl.known);
  return { bullets, chambers, chance: bullets / chambers };
}

/** Next player still in the round after `index` (in seat order). */
export function nextAlive(index: number, alive: readonly boolean[]): number {
  const n = alive.length;
  for (let step = 1; step <= n; step++) {
    const i = (index + step) % n;
    if (alive[i]) return i;
  }
  return index;
}

export function aliveCount(alive: readonly boolean[]): number {
  return alive.filter(Boolean).length;
}

export function buildResult(totals: Readonly<Record<string, number>>, pulls: number): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats: { pulls } };
}
