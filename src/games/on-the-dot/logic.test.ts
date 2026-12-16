import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  OVERRUN_MS,
  finalTarget,
  levelFor,
  limitMs,
  makeTarget,
  nextCombo,
  planRound,
  points,
  rate,
  secs,
  shown,
  signed,
  standings,
  targetAt,
  type Mods,
} from './logic';

const NONE: Mods = { stretch: false, ghost: false, shift: false, runaway: false };
const ALL: Mods = { stretch: true, ghost: true, shift: true, runaway: true };

describe('scoring', () => {
  it('rates by how far off the stop was', () => {
    expect(rate(0)).toBe('perfect');
    expect(rate(-10)).toBe('perfect');
    expect(rate(40)).toBe('great');
    expect(rate(-120)).toBe('good');
    expect(rate(300)).toBe('ok');
    expect(rate(900)).toBe('miss');
    expect(rate(null)).toBe('miss');
  });

  it('gives 1000 dead on, less the further off, nothing past the overrun', () => {
    expect(points(5, 0)).toBe(1000);
    expect(points(150, 0)).toBe(810);
    expect(points(-750, 0)).toBe(450);
    expect(points(OVERRUN_MS, 0)).toBe(0);
    expect(points(null, 0)).toBe(0);
    expect(points(150, 1)).toBeLessThan(points(150, 2));
  });

  it('keeps a streak on great-or-better stops only', () => {
    expect(nextCombo(0, 5)).toBe(1);
    expect(nextCombo(1, 40)).toBe(2);
    expect(nextCombo(2, 200)).toBe(0);
    expect(nextCombo(2, null)).toBe(0);
  });

  it('ranks totals, ties share a place', () => {
    expect(standings({ a: 500, b: 900, c: 500 })).toEqual([
      { id: 'b', total: 900, place: 1 },
      { id: 'a', total: 500, place: 2 },
      { id: 'c', total: 500, place: 2 },
    ]);
  });

  it('formats seconds and differences', () => {
    expect(secs(5000)).toBe('5.00');
    expect(secs(7374)).toBe('7.37');
    expect(signed(120)).toBe('+0.12');
    expect(signed(-300)).toBe('−0.30');
  });
});

describe('rounds', () => {
  it('ramps from easy to hard', () => {
    const levels = Array.from({ length: 10 }, (_, i) => levelFor('ramp', i, 10));
    expect(levels[0]).toBe('easy');
    expect(levels[9]).toBe('hard');
    expect(levels).toContain('normal');
    expect(levelFor('hard', 0, 10)).toBe('hard');
  });

  it('targets fit their level', () => {
    const rng = createRng(4);
    for (let i = 0; i < 200; i++) {
      const e = makeTarget(rng, 'easy');
      expect(e % 500).toBe(0);
      expect(e).toBeGreaterThanOrEqual(3000);
      expect(e).toBeLessThanOrEqual(5000);
      const h = makeTarget(rng, 'hard');
      expect(h).toBeGreaterThanOrEqual(5000);
      expect(h).toBeLessThanOrEqual(12000);
    }
  });

  it('the clock shows on easy, vanishes at 1.5 s on normal and at once on hard', () => {
    const rng = createRng(1);
    expect(shown(planRound(rng, 'easy', NONE), 4000)).toEqual({ value: 4000, ghost: false });
    const n = planRound(rng, 'normal', NONE);
    expect(shown(n, 1000)).not.toBeNull();
    expect(shown(n, 1600)).toBeNull();
    expect(shown(planRound(rng, 'hard', NONE), 10)).toBeNull();
  });

  it('troublemakers stay fair: shifts leave time to react, ghosts only while hidden', () => {
    for (let s = 1; s <= 300; s++) {
      const rng = createRng(s);
      const p = planRound(rng, rng.pick(['easy', 'normal', 'hard'] as const), ALL);
      if (p.shift) {
        expect(p.shift.to - p.shift.at).toBeGreaterThanOrEqual(1500);
        expect(targetAt(p, p.shift.at - 1)).toBe(p.target);
        expect(targetAt(p, p.shift.at)).toBe(p.shift.to);
      }
      for (const g of p.ghosts) {
        expect(g.at).toBeGreaterThanOrEqual(p.hideAt === Infinity ? 0 : p.hideAt);
        expect(shown(p, g.at + 1)?.ghost ?? true).toBe(p.hideAt <= g.at);
      }
      if (p.speed !== 1) expect(p.hideAt).toBeGreaterThanOrEqual(1200);
      expect(limitMs(p)).toBe(finalTarget(p) + OVERRUN_MS);
    }
  });

  it('a stretched clock reads wrong while visible', () => {
    let p = planRound(createRng(1), 'easy', { ...NONE, stretch: true });
    for (let s = 2; p.speed === 1; s++) p = planRound(createRng(s), 'easy', { ...NONE, stretch: true });
    expect(shown(p, 1000)!.value).toBe(1000 * p.speed);
  });
});
