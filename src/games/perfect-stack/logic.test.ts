import { describe, expect, it } from 'vitest';
import { GROW_AFTER, GROW_STEP, drop, grow, layerColor, pingPong, slideSpeed } from './logic';

describe('perfect stack rules', () => {
  const below = { x: 0.2, w: 0.6 };

  it('snaps near-perfect drops', () => {
    expect(drop(below, { x: 0.21, w: 0.6 })).toEqual({ kind: 'perfect', layer: { x: 0.2, w: 0.6 } });
  });

  it('slices off the overhang on either side', () => {
    const right = drop(below, { x: 0.3, w: 0.6 });
    expect(right.kind).toBe('cut');
    if (right.kind === 'cut') {
      expect(right.layer.x).toBeCloseTo(0.3);
      expect(right.layer.w).toBeCloseTo(0.5);
      expect(right.debris.x).toBeCloseTo(0.8);
      expect(right.debris.w).toBeCloseTo(0.1);
    }
    const left = drop(below, { x: 0.05, w: 0.6 });
    if (left.kind === 'cut') {
      expect(left.layer.x).toBeCloseTo(0.2);
      expect(left.layer.w).toBeCloseTo(0.45);
      expect(left.debris).toEqual({ x: 0.05, w: expect.closeTo(0.15) });
    }
  });

  it('misses when nothing overlaps', () => {
    expect(drop(below, { x: 0.85, w: 0.1 })).toEqual({ kind: 'miss' });
  });

  it('grows back after a streak, capped and on screen', () => {
    const l = { x: 0.3, w: 0.3 };
    expect(grow(l, GROW_AFTER - 1, 0.6)).toBe(l);
    const g = grow(l, GROW_AFTER, 0.6);
    expect(g.w).toBeCloseTo(0.3 + GROW_STEP);
    expect(grow({ x: 0.95, w: 0.05 }, 5, 0.6).x + grow({ x: 0.95, w: 0.05 }, 5, 0.6).w).toBeLessThanOrEqual(
      1,
    );
    expect(grow({ x: 0.2, w: 0.6 }, 9, 0.6).w).toBe(0.6);
  });

  it('speeds up, bounces between walls and changes colour by tier', () => {
    expect(slideSpeed(0, false)).toBeCloseTo(0.45);
    expect(slideSpeed(500, false)).toBe(1.5);
    expect(slideSpeed(0, true)).toBeGreaterThan(slideSpeed(0, false));
    expect(pingPong(0.2, 0.6)).toBeCloseTo(0.2);
    expect(pingPong(0.6, 0.6)).toBeCloseTo(0.2);
    expect(pingPong(0.8, 0.6)).toBeCloseTo(0);
    expect(layerColor(0)).not.toBe(layerColor(10));
  });
});
