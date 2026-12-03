/**
 * Perfect Stack rules (pure, unit-tested). See README.md.
 * Build a cake tower: each new layer slides across, tap to drop it. Whatever hangs over
 * the layer below is sliced off; a near-perfect drop snaps exactly and builds a streak
 * that slowly widens the cake again. Units: fractions of the play width.
 */
export interface Layer {
  /** Left edge. */
  x: number;
  w: number;
}

export const PERFECT_TOLERANCE = 0.014;
export const GROW_STEP = 0.025;
export const GROW_AFTER = 3;

export type Drop =
  { kind: 'miss' } | { kind: 'perfect'; layer: Layer } | { kind: 'cut'; layer: Layer; debris: Layer };

export function drop(below: Layer, moving: Layer): Drop {
  const offset = moving.x - below.x;
  if (Math.abs(offset) <= PERFECT_TOLERANCE)
    return { kind: 'perfect', layer: { x: below.x, w: Math.min(below.w, moving.w) } };
  const left = Math.max(below.x, moving.x);
  const right = Math.min(below.x + below.w, moving.x + moving.w);
  if (right - left <= 0.002) return { kind: 'miss' };
  const layer = { x: left, w: right - left };
  const debris =
    offset > 0 ? { x: right, w: moving.x + moving.w - right } : { x: moving.x, w: left - moving.x };
  return { kind: 'cut', layer, debris };
}

/** After GROW_AFTER perfects in a row, each further perfect widens the layer (centred, capped). */
export function grow(layer: Layer, streak: number, maxW: number): Layer {
  if (streak < GROW_AFTER) return layer;
  const w = Math.min(maxW, layer.w + GROW_STEP);
  const x = Math.min(1 - w, Math.max(0, layer.x - (w - layer.w) / 2));
  return { x, w };
}

/** Slide speed (widths per second) for the n-th layer. */
export function slideSpeed(n: number, fast: boolean): number {
  return Math.min(1.5, 0.45 + n * 0.022) * (fast ? 1.45 : 1);
}

/** Ping-pong position of a layer of width `w` travelling `dist` widths from the left wall. */
export function pingPong(dist: number, w: number): number {
  const span = 1 - w;
  if (span <= 0) return 0;
  const k = dist % (2 * span);
  return k <= span ? k : 2 * span - k;
}

/** Frosting colour per layer; the palette shifts every 10 layers (a new "tier"). */
const TIERS = [
  ['#ff9ec7', '#ffd1e3'],
  ['#9ad1ff', '#d6ecff'],
  ['#ffd36e', '#fff0c2'],
  ['#a8e6a1', '#ddf7d8'],
  ['#c7a6ff', '#e9dcff'],
];
export function layerColor(n: number): string {
  const tier = TIERS[Math.floor(n / 10) % TIERS.length]!;
  return tier[n % 2]!;
}
