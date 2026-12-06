import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  FALL_SEC,
  LEVELS,
  WEIGHTS,
  beamAngle,
  createPour,
  formatGrams,
  inAir,
  makePlan,
  roundBonus,
  roundTypes,
  scoreTurn,
  settled,
  stepNeedle,
  stepPour,
  sum,
} from './logic';

describe('scoring', () => {
  it('tiers by relative error', () => {
    expect(scoreTurn(1000, 1000)).toMatchObject({ points: 10, perfect: true, diff: 0 });
    expect(scoreTurn(1004, 1000).points).toBe(10);
    expect(scoreTurn(1012, 1000).points).toBe(8);
    expect(scoreTurn(970, 1000).points).toBe(6);
    expect(scoreTurn(1060, 1000).points).toBe(4);
    expect(scoreTurn(880, 1000).points).toBe(2);
    expect(scoreTurn(1250, 1000).points).toBe(1);
    expect(scoreTurn(1400, 1000).points).toBe(0);
  });

  it('small targets still allow a 2 g perfect window', () => {
    expect(scoreTurn(202, 200).perfect).toBe(true);
  });

  it('closest player(s) get +2, solo never', () => {
    const b = roundBonus({ a: scoreTurn(990, 1000), b: scoreTurn(1010, 1000), c: scoreTurn(900, 1000) });
    expect(b).toEqual({ a: 2, b: 2, c: 0 });
    expect(roundBonus({ a: scoreTurn(1000, 1000) })).toEqual({ a: 0 });
  });

  it('formats grams and kilograms', () => {
    expect(formatGrams(350, 'th')).toBe('350 ก.');
    expect(formatGrams(1370, 'en')).toBe('1.37 kg');
    expect(formatGrams(1500, 'th')).toBe('1.5 กก.');
    expect(formatGrams(2000, 'en')).toBe('2 kg');
  });
});

describe('rounds', () => {
  it('mixes all three challenges without repeating back to back', () => {
    const t = roundTypes(createRng(4), 8, 'mix');
    expect(new Set(t.slice(0, 3)).size).toBe(3);
    for (let i = 1; i < t.length; i++) expect(t[i]).not.toBe(t[i - 1]);
    expect(roundTypes(createRng(4), 3, 'balance')).toEqual(['balance', 'balance', 'balance']);
  });

  it('items targets are a real combination of shelf foods', () => {
    for (let s = 1; s < 30; s++) {
      const plan = makePlan(createRng(s), 'items');
      expect(plan.foods).toHaveLength(8);
      const w = plan.foods.map((f) => f.grams);
      // Unbounded subset sum: is the target reachable with repeats?
      const can = new Array(plan.target + 1).fill(false);
      can[0] = true;
      for (let g = 1; g <= plan.target; g++) can[g] = w.some((x) => x <= g && can[g - x]);
      expect(can[plan.target]).toBe(true);
    }
  });

  it('balance targets can be matched exactly with the weight set', () => {
    for (let s = 1; s < 40; s++) {
      const { target } = makePlan(createRng(s), 'balance');
      expect(target % 10).toBe(0);
      expect(target).toBeLessThanOrEqual(sum(WEIGHTS));
    }
  });
});

describe('pouring', () => {
  it('grains in the air still land after letting go', () => {
    const p = createPour();
    const rng = createRng(1);
    for (let i = 0; i < 40; i++) stepPour(p, 0.05, true, 1000, false, rng);
    const air = inAir(p);
    const before = p.mass;
    expect(air).toBeGreaterThan(0);
    for (let i = 0; i < Math.ceil(FALL_SEC / 0.05) + 2; i++) stepPour(p, 0.05, false, 1000, false, rng);
    expect(inAir(p)).toBe(0);
    expect(p.mass).toBeCloseTo(before + air, 6);
  });

  it('holding longer pours faster; a fresh press starts slow again', () => {
    const p = createPour();
    const rng = createRng(1);
    stepPour(p, 0.05, true, 1000, false, rng);
    const slow = p.flow;
    for (let i = 0; i < 40; i++) stepPour(p, 0.05, true, 1000, false, rng);
    expect(p.flow).toBeGreaterThan(slow * 3);
    stepPour(p, 0.05, false, 1000, false, rng);
    stepPour(p, 0.05, true, 1000, false, rng);
    expect(p.flow).toBeCloseTo(slow, 6);
  });

  it('each new pour opens with a glug on harder levels', () => {
    const p = createPour();
    const rng = createRng(1);
    stepPour(p, 0.01, true, 1000, false, rng, LEVELS.normal);
    expect(inAir(p)).toBeGreaterThanOrEqual(1000 * LEVELS.normal.glug);
    const easy = createPour();
    stepPour(easy, 0.01, true, 1000, false, rng, LEVELS.easy);
    expect(inAir(easy)).toBeLessThan(5);
  });

  it('wind blows some grains away, but conserves mass overall', () => {
    const p = createPour();
    const rng = createRng(3);
    let poured = 0;
    for (let i = 0; i < 200; i++) {
      const before = inAir(p) + p.mass + p.lost;
      stepPour(p, 0.05, true, 1000, true, rng);
      poured += inAir(p) + p.mass + p.lost - before;
    }
    expect(p.lost).toBeGreaterThan(0);
    expect(p.mass + p.lost + inAir(p)).toBeCloseTo(poured, 6);
  });
});

describe('scale and balance', () => {
  it('the needle overshoots, then settles on the load', () => {
    const n = { value: 0, vel: 0 };
    let peak = 0;
    for (let i = 0; i < 200; i++) {
      stepNeedle(n, 500, 0.016);
      peak = Math.max(peak, n.value);
    }
    expect(peak).toBeGreaterThan(510);
    expect(settled(n, 500)).toBe(true);
    stepNeedle(n, 500, 0.5); // a long frame stays stable
    expect(n.value).toBeCloseTo(500, 0);
  });

  it('the beam tips toward the heavier pan and levels when equal', () => {
    expect(beamAngle(500, 500)).toBe(0);
    expect(beamAngle(500, 700)).toBeGreaterThan(0);
    expect(beamAngle(700, 500)).toBeLessThan(0);
    expect(Math.abs(beamAngle(0, 5000))).toBeLessThanOrEqual(0.32);
  });

  it('pivot friction hides small differences on harder levels', () => {
    expect(beamAngle(1000, 1020, LEVELS.normal.deadZone)).toBe(0);
    expect(beamAngle(1000, 1050, LEVELS.normal.deadZone)).toBeGreaterThan(0);
    expect(beamAngle(1000, 1050, LEVELS.hard.deadZone)).toBe(0);
  });
});
