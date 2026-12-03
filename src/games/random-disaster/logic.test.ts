import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  GRAVITY,
  GROUND_LEFT,
  GROUND_RIGHT,
  GROUND_TOP,
  PLATFORMS,
  calmGap,
  gravityFor,
  isOut,
  jumpHeight,
  nextDisaster,
  walkDir,
} from './logic';

describe('random disaster rules', () => {
  it('never repeats a disaster back to back', () => {
    const rng = createRng(3);
    let last = nextDisaster(rng, null);
    const seen = new Set([last]);
    for (let i = 0; i < 200; i++) {
      const d = nextDisaster(rng, last);
      expect(d).not.toBe(last);
      seen.add(d);
      last = d;
    }
    expect(seen.size).toBe(5);
  });

  it('calms get shorter, and much shorter with chaos', () => {
    const rng = createRng(4);
    for (let i = 0; i < 50; i++) {
      expect(calmGap(rng, 0, false)).toBeGreaterThanOrEqual(5500);
      expect(calmGap(rng, 999_999, false)).toBeLessThanOrEqual(4500);
      expect(calmGap(rng, 0, true)).toBeLessThan(3800);
    }
  });

  it('turns runners around at the island edge only when on the ground', () => {
    expect(walkDir(GROUND_LEFT + 0.3, -1, true, 0.4)).toBe(1);
    expect(walkDir(GROUND_RIGHT - 0.3, 1, true, 0.4)).toBe(-1);
    expect(walkDir(GROUND_LEFT + 0.3, -1, false, 0.4)).toBe(-1);
    expect(walkDir(8, 1, true, 0.4)).toBe(1);
  });

  it('knows who is out', () => {
    expect(isOut(8, -1.5, false, false)).toBe(true);
    expect(isOut(8, 2, true, true)).toBe(true);
    expect(isOut(8, 2, true, false)).toBe(false);
    expect(isOut(8, 4, false, true)).toBe(false);
  });

  it('can reach the low platforms by jumping from the ground', () => {
    const lowTop = PLATFORMS[0]!.y + PLATFORMS[0]!.hh;
    expect(GROUND_TOP + jumpHeight(GRAVITY)).toBeGreaterThan(lowTop + 0.3);
    const highTop = PLATFORMS[2]!.y + PLATFORMS[2]!.hh;
    expect(lowTop + jumpHeight(GRAVITY)).toBeGreaterThan(highTop + 0.3);
    expect(gravityFor('lowgrav', false)).toBeGreaterThan(GRAVITY);
    expect(gravityFor(null, true)).toBeGreaterThan(GRAVITY);
  });
});
