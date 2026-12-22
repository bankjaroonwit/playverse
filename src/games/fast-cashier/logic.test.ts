import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  DRAWER,
  FAKE_BONUS,
  LEAVE_LOSS,
  OUT_MS,
  Shift,
  TRAY_MAX,
  breakDown,
  makeQueue,
  points,
  sum,
  type Customer,
  type Mods,
} from './logic';

const NONE: Mods = { empty: false, extra: false, fake: false, cat: false };
const ALL: Mods = { empty: true, extra: true, fake: true, cat: true };

const customer = (over: Partial<Customer> = {}): Customer => ({
  kind: 'uncle',
  items: [],
  price: 63,
  paid: [100],
  patienceMs: 10_000,
  level: 1,
  missing: [],
  extra: null,
  fake: null,
  ...over,
});
const give = (s: Shift, ...vs: number[]) => vs.forEach((v) => expect(s.put(v)).toBe(true));

describe('fast cashier: the queue', () => {
  it('every customer can be served, whatever the modifiers', () => {
    for (const mods of [NONE, ALL])
      for (const d of ['easy', 'normal', 'hard'] as const)
        for (let seed = 1; seed <= 60; seed++)
          for (const c of makeQueue(createRng(seed), 40, d, mods)) {
            expect(c.items.length).toBeGreaterThan(0);
            expect(new Set(c.items).size).toBe(c.items.length);
            expect(c.price).toBe(sum(c.items.map((x) => x.price)));
            const from = DRAWER.filter((v) => !c.missing.includes(v));
            for (const change of [
              sum(c.paid) - c.price,
              sum(c.paid) - c.price - (c.extra?.item.price ?? 0),
            ]) {
              expect(change).toBeGreaterThan(0);
              const pieces = breakDown(change, from);
              expect(sum(pieces)).toBe(change);
              expect(pieces.length).toBeLessThanOrEqual(TRAY_MAX);
            }
          }
  });

  it('starts with round prices and gets harder', () => {
    const q = makeQueue(createRng(3), 30, 'normal', NONE);
    expect(q.slice(0, 3).every((c) => c.price % 5 === 0 && c.price <= 95)).toBe(true);
    expect(q.slice(12).some((c) => c.price > 200)).toBe(true);
    expect(q.every((c) => !c.fake && !c.extra && !c.missing.length)).toBe(true);
  });

  it('is the same queue for the same seed', () => {
    expect(makeQueue(createRng(9), 20, 'hard', ALL)).toEqual(makeQueue(createRng(9), 20, 'hard', ALL));
  });
});

describe('fast cashier: a shift', () => {
  it('pays for exact change, then brings the next customer', () => {
    const s = new Shift([customer(), customer({ price: 50 })], 60);
    give(s, 20, 10, 5, 2);
    expect(s.serve()).toEqual([{ type: 'right', pts: 220, neat: true }]);
    expect(s.serve()).toEqual([]); // no double pay while they walk off
    expect(s.put(1)).toBe(false);
    expect(s.step(OUT_MS)).toEqual([{ type: 'next' }]);
    expect(s.view()).toMatchObject({ i: 1, tray: [], score: 220, streak: 1, served: 1, price: 50 });
  });

  it('wrong change breaks the streak and costs patience, and can be fixed', () => {
    const s = new Shift([customer()], 60);
    give(s, 20, 20);
    expect(s.serve()).toEqual([{ type: 'wrong', diff: 3 }]);
    expect(s.view().left).toBeCloseTo(0.8);
    s.take(s.view().tray[1]!.id);
    give(s, 10, 5, 1, 1);
    expect(s.serve()[0]).toMatchObject({ type: 'right', neat: false });
  });

  it('a customer who waits too long leaves, and the score never goes below 0', () => {
    const s = new Shift([customer()], 60);
    expect(s.step(10_000)).toEqual([{ type: 'left' }]);
    expect(s.view()).toMatchObject({ phase: 'angry', score: 0, lost: 1 });
    expect(LEAVE_LOSS).toBeGreaterThan(0);
  });

  it('running out of patience on a wrong try makes them leave at once', () => {
    const s = new Shift([customer()], 60);
    s.step(8_500);
    give(s, 1);
    expect(s.serve().map((e) => e.type)).toEqual(['wrong', 'left']);
  });

  it('one more item changes the price partway', () => {
    const extra = { item: { icon: '', th: '', en: '', price: 7 }, at: 0.3 };
    const s = new Shift([customer({ extra })], 60);
    expect(s.view().price).toBe(63);
    expect(s.step(3_000)).toEqual([{ type: 'extra' }]);
    expect(s.view().price).toBe(70);
    expect(s.step(16)).toEqual([]);
    give(s, 20, 10);
    expect(s.serve()[0]!.type).toBe('right');
  });

  it('forged notes: catching pays, taking one costs, accusing the innocent annoys', () => {
    const s = new Shift([customer({ fake: 'face' }), customer({ fake: 'color' }), customer()], 60);
    expect(s.reject()).toEqual([{ type: 'caught', pts: FAKE_BONUS }]);
    expect(s.view().served).toBe(1);
    s.step(OUT_MS);
    give(s, 20, 10, 5, 2);
    expect(s.serve()).toEqual([{ type: 'fooled' }]);
    expect(s.view()).toMatchObject({ score: 50, streak: 0 });
    s.step(OUT_MS);
    expect(s.reject()).toEqual([{ type: 'accused' }]);
    expect(s.view().phase).toBe('serve');
  });

  it('an empty drawer refuses that money, and the tray has a limit', () => {
    const s = new Shift([customer({ missing: [10] })], 60);
    expect(s.put(10)).toBe(false);
    for (let i = 0; i < TRAY_MAX; i++) expect(s.put(1)).toBe(true);
    expect(s.put(1)).toBe(false);
    expect(s.swipe(0.999)).toBe(1);
    expect(s.view().tray).toHaveLength(TRAY_MAX - 1);
  });

  it('ends on time, once', () => {
    const s = new Shift([customer()], 5);
    expect(s.step(5_000)).toEqual([{ type: 'over' }]);
    expect(s.step(5_000)).toEqual([]);
    expect(s.serve()).toEqual([]);
  });

  it('speed, hurry and streaks pay more', () => {
    expect(points(1, 1, 'uncle')).toBe(200);
    expect(points(0, 1, 'uncle')).toBe(100);
    expect(points(1, 1, 'rider')).toBe(300);
    expect(points(1, 3, 'uncle')).toBe(240);
    expect(points(1, 99, 'uncle')).toBe(400);
  });
});
