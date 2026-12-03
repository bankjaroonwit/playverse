import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  MAX_BOOST,
  START,
  canBuy,
  chaosGap,
  cost,
  multiplier,
  perSecond,
  perTap,
  rainCoin,
  tax,
} from './logic';

describe('clickageddon rules', () => {
  it('prices rise with each level', () => {
    for (const u of ['finger', 'robot', 'boost'] as const) {
      expect(cost(u, 1)).toBeGreaterThan(cost(u, 0));
      expect(cost(u, 5)).toBeGreaterThan(cost(u, 4));
    }
    expect(cost('finger', 0)).toBe(12);
  });

  it('only buys what you can afford; boost is capped', () => {
    expect(canBuy('finger', START, 11)).toBe(false);
    expect(canBuy('finger', START, 12)).toBe(true);
    expect(canBuy('boost', { ...START, boost: MAX_BOOST }, 1e9)).toBe(false);
  });

  it('income grows with upgrades and fever', () => {
    expect(perTap(START, false)).toBe(1);
    expect(perTap({ ...START, finger: 2 }, false)).toBe(3);
    expect(perTap({ ...START, boost: 1 }, false)).toBe(1.5);
    expect(perTap(START, true)).toBe(3);
    expect(perSecond(START, false)).toBe(0);
    expect(perSecond({ ...START, robot: 2 }, false)).toBe(3);
    expect(multiplier({ ...START, boost: 2 }, true)).toBeCloseTo(6.75);
    expect(rainCoin(START)).toBe(5);
  });

  it('chaos comes more often when doubled; tax hits the wallet only', () => {
    const rng = createRng(1);
    for (let i = 0; i < 50; i++) {
      expect(chaosGap(rng, false)).toBeGreaterThanOrEqual(6000);
      expect(chaosGap(rng, true)).toBeLessThan(5000);
    }
    expect(tax(100, false)).toBe(25);
    expect(tax(100, true)).toBe(50);
  });
});
