import type { SeededRng } from '@/core/services';

/**
 * On the Dot rules (pure, unit-tested). A target time is shown, a stopwatch runs from 0
 * and the player stops it as close to the target as they can. The clock may vanish
 * partway (count in your head); troublemakers bend what the clock shows.
 */

export type Level = 'easy' | 'normal' | 'hard';
export type Difficulty = Level | 'ramp';

export interface Mods {
  /** The visible clock runs a little fast or slow. */
  stretch: boolean;
  /** Wrong numbers flash up once the clock has vanished. */
  ghost: boolean;
  /** The target changes partway through. */
  shift: boolean;
  /** The stop button hops around. */
  runaway: boolean;
}

export interface RoundPlan {
  level: Level;
  /** The target shown at the start, in ms. */
  target: number;
  /** The clock vanishes at this time (ms); Infinity = never. */
  hideAt: number;
  /** How fast the visible clock runs (1 = true time). */
  speed: number;
  /** Fake readings flashed while the clock is hidden: when, for how long, and what. */
  ghosts: { at: number; ms: number; value: number }[];
  /** A new target announced partway, or null. */
  shift: { at: number; to: number } | null;
}

/** Past the target by this much, the round stops by itself (a miss). */
export const OVERRUN_MS = 1500;
/** Within this of the target counts as dead on. */
export const PERFECT_MS = 10;

export type Rating = 'perfect' | 'great' | 'good' | 'ok' | 'miss';

export function rate(errMs: number | null): Rating {
  if (errMs === null) return 'miss';
  const e = Math.abs(errMs);
  if (e <= PERFECT_MS) return 'perfect';
  if (e <= 50) return 'great';
  if (e <= 150) return 'good';
  if (e <= 400) return 'ok';
  return 'miss';
}

/**
 * Points for one stop: 1000 dead on, then sliding down to 0 at 1.5 s off; a streak of
 * great-or-better stops adds 100 per step.
 */
export function points(errMs: number | null, combo: number): number {
  if (errMs === null) return 0;
  const e = Math.abs(errMs);
  const base = e <= PERFECT_MS ? 1000 : Math.max(0, Math.round(900 * (1 - e / OVERRUN_MS)));
  return base + (combo > 1 ? (combo - 1) * 100 : 0);
}

/** The streak after a stop: great or better keeps it going. */
export function nextCombo(combo: number, errMs: number | null): number {
  const r = rate(errMs);
  return r === 'perfect' || r === 'great' ? combo + 1 : 0;
}

/** Difficulty of round `i` (0-based) of `n`: "ramp" climbs easy → normal → hard. */
export function levelFor(d: Difficulty, i: number, n: number): Level {
  if (d !== 'ramp') return d;
  const f = n <= 1 ? 1 : i / (n - 1);
  return f < 0.3 ? 'easy' : f < 0.65 ? 'normal' : 'hard';
}

const round10 = (n: number) => Math.round(n / 10) * 10;

/** A target in ms for a level: whole/half seconds, tenths, then odd hundredths. */
export function makeTarget(rng: SeededRng, level: Level): number {
  if (level === 'easy') return rng.int(6, 10) * 500; // 3.00–5.00 in halves
  if (level === 'normal') return rng.int(40, 80) * 100; // 4.0–8.0
  return rng.int(500, 1200) * 10; // 5.00–12.00
}

/** Plan a round: target, when the clock vanishes, and any troublemakers that strike. */
export function planRound(
  rng: SeededRng,
  level: Level,
  mods: Mods,
  target = makeTarget(rng, level),
): RoundPlan {
  let hideAt = level === 'easy' ? Infinity : level === 'normal' ? 1500 : 0;
  let speed = 1;
  if (mods.stretch && rng.chance(0.6)) {
    speed = rng.pick([0.8, 0.85, 1.15, 1.25]);
    // The trick needs a clock to watch for a moment.
    hideAt = Math.min(hideAt, Math.max(1200, Math.round(target * 0.45)));
    if (level !== 'easy') hideAt = Math.max(hideAt, 1200);
  }
  let shift: RoundPlan['shift'] = null;
  if (mods.shift && rng.chance(0.55)) {
    const at = round10(rng.int(1000, Math.max(1100, target - 1500)));
    let to = target + rng.pick([-1, 1]) * rng.int(3, 10) * 100;
    if (to - at < 1500) to = target + rng.int(3, 10) * 100;
    shift = { at, to };
  }
  const ghosts: RoundPlan['ghosts'] = [];
  const goal = shift?.to ?? target;
  if (mods.ghost && rng.chance(0.65)) {
    const from = Math.max(hideAt === Infinity ? 0 : hideAt, 600) + 400;
    const n = rng.int(1, 2);
    for (let k = 0; k < n; k++) {
      const at = round10(rng.int(from, Math.max(from + 100, goal - 700)));
      const off = rng.pick([-1, 1]) * rng.int(5, 15) * 100;
      ghosts.push({ at, ms: 260, value: Math.max(0, at + off) });
    }
    ghosts.sort((a, b) => a.at - b.at);
  }
  return { level, target, hideAt, speed, ghosts, shift };
}

/** The target in force at time `t`. */
export function targetAt(p: RoundPlan, t: number): number {
  return p.shift && t >= p.shift.at ? p.shift.to : p.target;
}

/** The final target, what the stop is judged against. */
export const finalTarget = (p: RoundPlan) => p.shift?.to ?? p.target;

/** When the round stops by itself. */
export const limitMs = (p: RoundPlan) => finalTarget(p) + OVERRUN_MS;

/**
 * What the clock shows at time `t`: the (maybe stretched) reading while visible, a ghost
 * number when one is flashing, otherwise null (hidden).
 */
export function shown(p: RoundPlan, t: number): { value: number; ghost: boolean } | null {
  if (t < p.hideAt) return { value: t * p.speed, ghost: false };
  const g = p.ghosts.find((x) => t >= x.at && t < x.at + x.ms);
  return g ? { value: g.value, ghost: true } : null;
}

/** "5.00" style seconds. */
export const secs = (ms: number) => (Math.max(0, ms) / 1000).toFixed(2);

/** "+0.12" / "−0.30" style difference. */
export const signed = (ms: number) => `${ms >= 0 ? '+' : '−'}${(Math.abs(ms) / 1000).toFixed(2)}`;

/** Totals per player → best first. Ties share a place. */
export function standings(totals: Record<string, number>): { id: string; total: number; place: number }[] {
  const rows = Object.entries(totals)
    .map(([id, total]) => ({ id, total }))
    .sort((a, b) => b.total - a.total);
  return rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.total === r.total) + 1 }));
}
