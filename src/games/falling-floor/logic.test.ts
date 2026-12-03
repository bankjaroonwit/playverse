import { describe, expect, it } from 'vitest';
import {
  RADIUS,
  approach,
  collide,
  gridSize,
  randomCrackGap,
  spawns,
  standLimitMs,
  tileIndex,
} from './logic';

describe('falling floor rules', () => {
  it('maps points to tiles and knows the edge', () => {
    const { cols, rows } = gridSize(false);
    expect(tileIndex({ x: 0.5, y: 0.5 }, cols, rows)).toBe(0);
    expect(tileIndex({ x: 2.2, y: 1.7 }, cols, rows)).toBe(cols + 2);
    expect(tileIndex({ x: -0.1, y: 1 }, cols, rows)).toBe(-1);
    expect(tileIndex({ x: cols, y: 1 }, cols, rows)).toBe(-1);
  });

  it('cracks faster over time and with the fast modifier', () => {
    expect(randomCrackGap(0, false)).toBe(2400);
    expect(randomCrackGap(999_999, false)).toBe(550);
    expect(randomCrackGap(0, true)).toBeLessThan(2400);
    expect(standLimitMs(true)).toBeLessThan(standLimitMs(false));
  });

  it('spawns everyone on the floor, apart', () => {
    const { cols, rows } = gridSize(true);
    for (const n of [1, 2, 3, 4]) {
      const s = spawns(n, cols, rows);
      expect(s).toHaveLength(n);
      for (const p of s) expect(tileIndex(p, cols, rows)).toBeGreaterThanOrEqual(0);
    }
  });

  it('separates overlapping blobs and transfers a shove', () => {
    const a = { p: { x: 0, y: 0 }, v: { x: 3, y: 0 } };
    const b = { p: { x: RADIUS, y: 0 }, v: { x: 0, y: 0 } };
    expect(collide(a, b)).toBe(true);
    expect(b.p.x - a.p.x).toBeCloseTo(RADIUS * 2);
    expect(b.v.x).toBeGreaterThan(3);
    expect(collide({ p: { x: 0, y: 0 }, v: { x: 0, y: 0 } }, { p: { x: 5, y: 0 }, v: { x: 0, y: 0 } })).toBe(
      false,
    );
  });

  it('eases velocity toward the target, slower on ice', () => {
    const fast = approach({ x: 0, y: 0 }, { x: 4, y: 0 }, 12, 0.05);
    const ice = approach({ x: 0, y: 0 }, { x: 4, y: 0 }, 2, 0.05);
    expect(fast.x).toBeGreaterThan(ice.x);
  });
});
