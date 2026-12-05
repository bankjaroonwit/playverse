import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CHAMBERS,
  aliveCount,
  bulletCount,
  buildResult,
  loadCylinder,
  nextAlive,
  odds,
  pull,
  spin,
  type Cylinder,
} from './logic';

describe('cylinder', () => {
  it('loads the asked number of bullets (1 to 5)', () => {
    for (let seed = 1; seed < 30; seed++) {
      const rng = createRng(seed);
      expect(bulletCount(loadCylinder(rng, 1))).toBe(1);
      expect(bulletCount(loadCylinder(rng, 2))).toBe(2);
      expect(bulletCount(loadCylinder(rng, 9))).toBe(CHAMBERS - 1);
      const c = loadCylinder(rng, 1);
      expect(c.loaded).toHaveLength(CHAMBERS);
      expect(c.pos).toBeGreaterThanOrEqual(0);
      expect(c.pos).toBeLessThan(CHAMBERS);
      expect(c.known).toBe(0);
    }
  });

  it('one bullet always fires within six pulls, and odds rise each click', () => {
    for (let seed = 1; seed < 50; seed++) {
      let c = loadCylinder(createRng(seed), 1);
      let pulls = 0;
      let fired = false;
      let last = 0;
      while (!fired) {
        const o = odds(c);
        expect(o.chance).toBeGreaterThan(last);
        last = o.chance;
        const r = pull(c);
        fired = r.fired;
        c = r.cyl;
        pulls++;
      }
      expect(pulls).toBeLessThanOrEqual(CHAMBERS);
    }
  });

  it('the last unseen chamber is certain', () => {
    const c: Cylinder = { loaded: [false, false, false, false, false, true], pos: 0, known: 0 };
    let cur = c;
    for (let i = 0; i < 5; i++) {
      const r = pull(cur);
      expect(r.fired).toBe(false);
      cur = r.cyl;
    }
    expect(odds(cur)).toEqual({ bullets: 1, chambers: 1, chance: 1 });
    expect(pull(cur).fired).toBe(true);
  });

  it('a spin resets what everyone knows', () => {
    const rng = createRng(4);
    let c = loadCylinder(rng, 2);
    c = { ...c, known: 3 };
    expect(odds(c).chambers).toBe(3);
    const s = spin(rng, c);
    expect(s.known).toBe(0);
    expect(s.loaded).toEqual(c.loaded);
    expect(odds(s)).toEqual({ bullets: 2, chambers: 6, chance: 2 / 6 });
  });
});

describe('turns and scoring', () => {
  it('skips players who are out', () => {
    expect(nextAlive(0, [true, false, true, true])).toBe(2);
    expect(nextAlive(3, [true, false, true, true])).toBe(0);
    expect(nextAlive(2, [false, false, true, false])).toBe(2);
    expect(aliveCount([true, false, true])).toBe(2);
  });

  it('most points wins', () => {
    const r = buildResult({ a: 2, b: 7, c: 3 }, 14);
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats).toEqual({ pulls: 14 });
  });
});
