import type { Play } from './levels';

export const FAIL_COST = 20;
export const HINT_COST = 50;
/** For holding out a while without making it. */
export const SECOND_PTS = 5;

export const starsFor = (used: number, ink: Play['ink']) => (used <= ink.three ? 3 : used <= ink.two ? 2 : 1);

export function pointsFor(o: {
  won: boolean;
  stars: number;
  bonus: number;
  fails: number;
  hint: boolean;
  bestMs: number;
}): number {
  if (!o.won) return Math.floor(o.bestMs / 1000) * SECOND_PTS;
  return Math.max(10, o.stars * 100 + o.bonus - o.fails * FAIL_COST - (o.hint ? HINT_COST : 0));
}
