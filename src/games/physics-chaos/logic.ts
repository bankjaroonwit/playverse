import type { GameResult, ZoneRect } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';

/**
 * Physics Chaos rules (pure, unit-tested). The physics itself lives in sim.ts (Planck.js).
 * Units are metres; the arena is a round platform centred at (0, 0).
 */
export interface Vec {
  x: number;
  y: number;
}

export const ARENA_RADIUS = 10;
export const MIN_ARENA_RADIUS = 4.5;
/** Seconds before the platform starts shrinking, and how long it takes to reach the minimum. */
export const SHRINK_DELAY_S = 15;
export const SHRINK_DURATION_S = 20;
/** Slower than v1 (2.8) after play-testing: easier to time. */
export const SPIN_RAD_PER_S = 1.9;
/** A quick tap dashes at DASH_MIN; holding charges up to DASH_MAX over CHARGE_MS. */
export const DASH_MIN = 8;
export const DASH_MAX = 15;
export const CHARGE_MS = 700;
export const DASH_COOLDOWN_MS = 450;
/** Aim assist: a dash snaps to the nearest opponent within this angle of the arrow. */
export const ASSIST_ANGLE = 0.42;
/** Outer band of the platform (fraction of radius) where fighters "teeter" and slow down. */
export const EDGE_BAND = 0.86;
export const POWER_DURATION_MS = 6000;
export const POWER_EVERY_MS = 6500;

export type PowerKind = 'big' | 'turbo' | 'heavy' | 'boom';
export const POWER_KINDS: readonly PowerKind[] = ['big', 'turbo', 'heavy', 'boom'];
export type Hazard = 'none' | 'bumpers' | 'sweeper';

/** Dash speed from how long the button was held; turbo adds 35%. */
export function dashSpeed(chargeMs: number, turbo = false): number {
  const k = Math.min(1, Math.max(0, chargeMs / CHARGE_MS));
  return (DASH_MIN + (DASH_MAX - DASH_MIN) * k) * (turbo ? 1.35 : 1);
}

/** Snap the dash direction to the closest-in-angle target inside the assist cone. */
export function assistAim(self: Vec, aim: number, targets: readonly Vec[], maxAngle = ASSIST_ANGLE): number {
  let best = aim;
  let bestDiff = maxAngle;
  for (const t of targets) {
    const a = Math.atan2(t.y - self.y, t.x - self.x);
    const d = Math.abs(wrapAngle(a - aim));
    if (d <= bestDiff) {
      bestDiff = d;
      best = a;
    }
  }
  return best;
}

/** True when a fighter is in the outer band and moving outwards (it gets extra grip). */
export function teetering(pos: Vec, vel: Vec, arenaRadius: number): boolean {
  const d = Math.hypot(pos.x, pos.y);
  if (d < arenaRadius * EDGE_BAND) return false;
  return pos.x * vel.x + pos.y * vel.y > 0;
}

/**
 * Hazard for a multiplayer round: round 1 is plain so everyone learns the controls,
 * then it varies. The "bumpers" modifier keeps bumpers in every round.
 */
export function roundHazard(round: number, roll: number, bumpersModifier: boolean): Hazard {
  if (bumpersModifier) return round > 1 && roll < 0.5 ? 'sweeper' : 'bumpers';
  if (round <= 1) return 'none';
  return roll < 0.4 ? 'sweeper' : roll < 0.75 ? 'bumpers' : 'none';
}

/** Solo hazard grows with knockouts. */
export function soloHazard(knockouts: number, bumpersModifier: boolean): Hazard {
  if (knockouts >= 6) return 'sweeper';
  return bumpersModifier || knockouts >= 3 ? 'bumpers' : 'none';
}

/** Random power-up spot inside the inner part of the platform. */
export function powerSpot(r1: number, r2: number, arenaRadius: number): Vec {
  const a = r1 * Math.PI * 2;
  const d = Math.sqrt(r2) * arenaRadius * 0.55;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d };
}

/** Platform radius `t` seconds into a round (constant in solo). */
export function arenaRadiusAt(t: number, shrinks: boolean): number {
  if (!shrinks || t <= SHRINK_DELAY_S) return ARENA_RADIUS;
  const k = Math.min(1, (t - SHRINK_DELAY_S) / SHRINK_DURATION_S);
  return ARENA_RADIUS - (ARENA_RADIUS - MIN_ARENA_RADIUS) * k;
}

/** A fighter falls once its centre leaves the platform. */
export function isOut(pos: Vec, radius: number): boolean {
  return Math.hypot(pos.x, pos.y) > radius;
}

/** Evenly spaced start positions on a circle, `count` fighters. */
export function spawnPositions(count: number, ringRadius = ARENA_RADIUS * 0.6, offset = Math.PI): Vec[] {
  return Array.from({ length: count }, (_, i) => {
    const a = offset + (i * 2 * Math.PI) / count;
    return { x: Math.cos(a) * ringRadius, y: Math.sin(a) * ringRadius };
  });
}

/** Angle normalised to (-π, π]. */
export function wrapAngle(a: number): number {
  let x = a % (2 * Math.PI);
  if (x <= -Math.PI) x += 2 * Math.PI;
  if (x > Math.PI) x -= 2 * Math.PI;
  return x;
}

/**
 * Bot decision: dash when the spinning aim points at the target, unless that would
 * carry it off the platform (aim pointing outwards while already near the edge).
 */
export function botShouldDash(
  self: Vec,
  aim: number,
  target: Vec,
  arenaRadius: number,
  tolerance = 0.28,
): boolean {
  const toTarget = Math.atan2(target.y - self.y, target.x - self.x);
  if (Math.abs(wrapAngle(aim - toTarget)) > tolerance) return false;
  const dist = Math.hypot(self.x, self.y);
  if (dist > arenaRadius * 0.65) {
    const outward = (Math.cos(aim) * self.x + Math.sin(aim) * self.y) / (dist || 1);
    if (outward > 0.3) return false;
  }
  return true;
}

/** Round state from who is still on the platform (multiplayer). */
export function roundOutcome(alive: readonly string[]): { over: boolean; winner: string | null } {
  if (alive.length > 1) return { over: false, winner: null };
  return { over: true, winner: alive[0] ?? null };
}

export function matchOver(wins: Readonly<Record<string, number>>, target: number): boolean {
  return Object.values(wins).some((w) => w >= target);
}

export function versusResult(
  wins: Readonly<Record<string, number>>,
  knockouts: Readonly<Record<string, number>>,
): GameResult {
  return {
    ...resultFromScores(wins, { scoreUnit: 'points' }),
    stats: { knockouts: Math.max(0, ...Object.values(knockouts)) },
  };
}

export function soloResult(playerId: string, knockouts: number): GameResult {
  return { ...resultFromScores({ [playerId]: knockouts }, { scoreUnit: 'count' }), stats: { knockouts } };
}

/**
 * Dash buttons along the short edges, facing the players who hold the phone sideways.
 * Solo: the whole screen is the button.
 */
export function buttonZones(count: number): ZoneRect[] {
  const w = 0.22;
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
