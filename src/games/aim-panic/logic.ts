import type { SeededRng } from '@/core/services';

/**
 * Aim Panic rules (pure, unit-tested). See README.md.
 * Targets pop up and shrink away; tap close to the centre for more points and keep a
 * combo going. Golden targets pay triple, clocks add time, bombs must be left alone.
 */
export type TargetKind = 'normal' | 'golden' | 'bomb' | 'clock';

export interface TargetSpec {
  kind: TargetKind;
  x: number;
  y: number;
  /** Radius as a fraction of the arena's shorter side. */
  r: number;
  lifeMs: number;
  vx: number;
  vy: number;
}

export const CLOCK_BONUS_MS = 2000;
export const BOMB_PENALTY = 100;
/** v2 after play-test ("too easy"): misses cost more, targets are smaller and shorter-lived. */
export const MISS_PENALTY = 30;
/** A normal or golden target that vanishes untouched. */
export const EXPIRE_PENALTY = 10;

/** Targets live shorter as the run goes on (1.3 s → 0.6 s over ~25 s). */
export function lifetimeMs(elapsedMs: number): number {
  return Math.round(Math.max(600, 1300 - elapsedMs / 36));
}

/** A new target every 0.7 s at first, down to 0.3 s. */
export function spawnGap(elapsedMs: number): number {
  return Math.round(Math.max(300, 700 - elapsedMs / 50));
}

export function rollKind(rng: SeededRng, decoys: boolean): TargetKind {
  const r = rng.next();
  const bomb = decoys ? 0.26 : 0.16;
  if (r < bomb) return 'bomb';
  if (r < bomb + 0.08) return 'golden';
  if (r < bomb + 0.11) return 'clock';
  return 'normal';
}

export function makeTarget(
  rng: SeededRng,
  elapsedMs: number,
  opts: { decoys: boolean; tiny: boolean; moving: boolean },
): TargetSpec {
  const kind = rollKind(rng, opts.decoys);
  const base = opts.tiny ? 0.045 : 0.068;
  const r = kind === 'golden' ? base * 0.65 : base;
  // Targets always drift a little later in the run; the modifier makes it fast from the start.
  const drift = opts.moving ? rng.range(0.1, 0.24) : elapsedMs > 12_000 ? rng.range(0, 0.1) : 0;
  const speed = drift;
  const a = rng.range(0, Math.PI * 2);
  return {
    kind,
    x: rng.range(0.12, 0.88),
    y: rng.range(0.14, 0.86),
    r,
    lifeMs: kind === 'golden' ? Math.round(lifetimeMs(elapsedMs) * 0.75) : lifetimeMs(elapsedMs),
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
  };
}

/** Accuracy points from how far from the centre you hit (0 = dead centre, 1 = rim). */
export function accuracyPoints(distanceRatio: number): number {
  if (distanceRatio <= 0.25) return 100;
  if (distanceRatio <= 0.6) return 50;
  return 20;
}

/** Combo multiplier: +0.5 every 8 hits in a row, up to ×3. */
export function comboMultiplier(combo: number): number {
  return Math.min(3, 1 + Math.floor(combo / 8) * 0.5);
}

export function hitPoints(kind: TargetKind, distanceRatio: number, combo: number): number {
  if (kind === 'bomb') return -BOMB_PENALTY;
  const base = accuracyPoints(distanceRatio) * (kind === 'golden' ? 3 : 1);
  return Math.round(base * comboMultiplier(combo));
}
