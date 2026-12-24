import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { BANK } from './bank';
import {
  EXIT_ROW,
  isOut,
  makeTroubles,
  movesFrom,
  parseLot,
  pickLots,
  pointsFor,
  reach,
  solve,
  starsFor,
  tankFor,
  type Tier,
} from './logic';

const LOT = ['......', '..B...', 'AAB...', '..B...', '......', 'CCC...'].join('');
const TIERS: Tier[] = ['easy', 'normal', 'hard'];

describe('parking jam', () => {
  it('reads a lot and knows how far each car can slide', () => {
    const { cars, start } = parseLot(LOT);
    expect(cars).toEqual([
      { horiz: true, line: 2, len: 2 },
      { horiz: false, line: 2, len: 3 },
      { horiz: true, line: 5, len: 3 },
    ]);
    expect(start).toEqual([0, 1, 0]);
    expect(reach(cars, start, 0)).toEqual([0, 0]);
    expect(reach(cars, start, 1)).toEqual([0, 2]); // the lorry at the bottom is in the way
    expect(reach(cars, start, 2)).toEqual([0, 3]);
  });

  it('on ice, cars only stop against something', () => {
    const { cars, start } = parseLot(LOT);
    expect(movesFrom(cars, start, false).filter((m) => m.car === 2)).toHaveLength(3);
    expect(movesFrom(cars, start, true).filter((m) => m.car === 2)).toEqual([{ car: 2, to: 3 }]);
  });

  it('finds the shortest way out: move the lorry, drop the blocker, drive', () => {
    const { cars, start } = parseLot(LOT);
    const way = solve(cars, start, false)!;
    expect(way).toHaveLength(3);
    expect(way[2]).toEqual({ car: 0, to: 4 });
    expect(solve(cars, [4, 1, 0], false)).toEqual([]);
    // A blocker that can never clear the row
    const shut = parseLot(['..B...', '..B...', 'AAB...', '..C...', '..C...', '..C...'].join(''));
    expect(solve(shut.cars, shut.start, false)).toBeNull();
  });

  // Split by difficulty so no single test runs long.
  for (const tier of TIERS)
    it(`every ${tier} lot is sound and its best number of moves is exact`, { timeout: 60_000 }, () => {
      expect(BANK[tier].length).toBeGreaterThanOrEqual(100);
      expect(new Set(BANK[tier].map((e) => e[0])).size).toBe(BANK[tier].length);
      for (const [map, best, iceBest] of BANK[tier]) {
        expect(map).toMatch(/^[.A-N]{36}$/);
        const { cars, start } = parseLot(map);
        expect(cars[0]).toEqual({ horiz: true, line: EXIT_ROW, len: 2 });
        expect(cars.every((c) => c.len === 2 || c.len === 3)).toBe(true);
        // Nothing else lies along the exit row: it could never get out of the way.
        expect(cars.slice(1).some((c) => c.horiz && c.line === EXIT_ROW)).toBe(false);
        // Each letter really is one straight car.
        expect(cars.reduce((n, c) => n + c.len, 0)).toBe(map.replace(/\./g, '').length);
        for (const [ice, want] of [
          [false, best],
          [true, iceBest],
        ] as const) {
          const way = solve(cars, start, ice)!;
          expect(way).toHaveLength(want);
          let pos: readonly number[] = start;
          for (const m of way) {
            expect(movesFrom(cars, pos, ice)).toContainEqual(m);
            pos = pos.map((p, k) => (k === m.car ? m.to : p));
          }
          expect(isOut(pos)).toBe(true);
        }
      }
    });

  it('picks different lots, easiest first, the same for the same seed', () => {
    for (const ice of [false, true]) {
      const lots = pickLots(createRng(3), 'normal', 8, ice);
      expect(lots).toHaveLength(8);
      expect(new Set(lots.map((l) => JSON.stringify(l))).size).toBe(8);
      expect(lots.map((l) => l.best)).toEqual(lots.map((l) => l.best).sort((a, b) => a - b));
      expect(pickLots(createRng(3), 'normal', 8, ice)).toEqual(lots);
    }
  });

  it('scores fewer moves higher and never below 10 for getting out', () => {
    expect([10, 12, 13, 17, 18].map((n) => starsFor(n, 10))).toEqual([3, 3, 2, 2, 1]);
    expect(starsFor(5, 4)).toBe(2);
    expect(pointsFor(10, 10, 40, 0)).toBe(390);
    expect(pointsFor(11, 10, 40, 50)).toBe(290);
    expect(pointsFor(99, 10, 0, 500)).toBe(10);
    for (let best = 4; best <= 30; best++) expect(tankFor(best)).toBeGreaterThan(best);
  });

  it('spaces out the cat and the guard, and stays quiet when they are off', () => {
    expect(makeTroubles(createRng(1), 300_000, false, false)).toEqual([]);
    const both = makeTroubles(createRng(1), 300_000, true, true);
    expect(both.some((x) => x.kind === 'cat') && both.some((x) => x.kind === 'guard')).toBe(true);
    expect(both.map((x) => x.at)).toEqual(both.map((x) => x.at).sort((a, b) => a - b));
    const guards = both.filter((x) => x.kind === 'guard').map((x) => x.at);
    guards.slice(1).forEach((at, i) => expect(at - guards[i]!).toBeGreaterThan(8000));
  });
});
