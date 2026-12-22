import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  DROP_MS,
  ITEMS,
  boxValue,
  finalItems,
  itemCount,
  makeBox,
  priceAt,
  settle,
  startPrice,
  type Mods,
} from './logic';

const NONE: Mods = { swap: false, blind: false, wild: false, gold: false };
const ALL: Mods = { swap: true, blind: true, wild: true, gold: true };

describe('boxes', () => {
  it('never repeat an item, and between them the players see everything', () => {
    for (let seed = 1; seed < 300; seed++) {
      for (const players of [3, 4, 5, 6]) {
        const box = makeBox(createRng(seed), players, NONE);
        expect(box.items).toHaveLength(itemCount(players));
        expect(box.items.every(Boolean)).toBe(true);
        expect(new Set(box.items.map((i) => i.id)).size).toBe(box.items.length);
        expect(box.sees).toHaveLength(players);
        expect(new Set(box.sees)).toEqual(new Set(box.items.map((_, i) => i)));
        expect(box.swap).toBeNull();
        expect(box.gold).toBe(false);
      }
    }
  });

  it('come out good, bad and in between', () => {
    const values = Array.from({ length: 300 }, (_, s) => boxValue(makeBox(createRng(s + 1), 4, NONE)));
    expect(values.filter((v) => v < 0).length).toBeGreaterThan(45);
    expect(values.filter((v) => v > 60).length).toBeGreaterThan(75);
  });

  it('troublemakers: one blindfold, a new item swapped in, double value', () => {
    let gold = 0;
    for (let seed = 1; seed < 200; seed++) {
      const box = makeBox(createRng(seed), 4, ALL);
      expect(box.sees.filter((s) => s === null)).toHaveLength(1);
      expect(box.items.map((i) => i.id)).not.toContain(box.swap!.item.id);
      const sum = finalItems(box).reduce((a, i) => a + i.value, 0);
      expect(finalItems(box)[box.swap!.index]).toBe(box.swap!.item);
      expect(boxValue(box)).toBe(box.gold ? sum * 2 : sum);
      if (box.gold) gold++;
    }
    expect(gold).toBeGreaterThan(40);
    expect(gold).toBeLessThan(120);
  });

  it('swaps every kind of item about equally often, in every box of a game', () => {
    for (const nth of [0, 1, 2]) {
      const seen: Record<string, number> = {};
      for (let seed = 1; seed <= 2000; seed++) {
        const rng = createRng(seed);
        const box = [0, 1, 2].map(() => makeBox(rng, 4, ALL))[nth]!;
        const id = box.items[box.swap!.index]!.id;
        seen[id] = (seen[id] ?? 0) + 1;
      }
      for (const item of ITEMS) {
        expect(seen[item.id], item.id).toBeGreaterThan(80); // an even split is 154
        expect(seen[item.id], item.id).toBeLessThan(240);
      }
    }
  });

  it('has enough items for the biggest box plus a swap, all one kind', () => {
    expect(ITEMS.filter((i) => i.value > 0).length).toBeGreaterThanOrEqual(5);
    expect(ITEMS.filter((i) => i.value < 0).length).toBeGreaterThanOrEqual(5);
  });
});

describe('the falling price', () => {
  it('starts at the top, only ever falls, and reaches 0 on time', () => {
    for (let seed = 1; seed < 60; seed++) {
      for (const curve of [[1, 0], makeBox(createRng(seed), 4, ALL).curve]) {
        expect(priceAt(120, 0, curve)).toBe(120);
        let last = 120;
        for (let ms = 0; ms <= DROP_MS; ms += 50) {
          const p = priceAt(120, ms, curve);
          expect(p).toBeLessThanOrEqual(last);
          last = p;
        }
        expect(last).toBe(0);
      }
    }
  });

  it('opens at what the richest can pay, within limits', () => {
    expect(startPrice([100, 80], false)).toBe(100);
    expect(startPrice([5, 0], false)).toBe(40);
    expect(startPrice([900], false)).toBe(180);
    expect(startPrice([900], true)).toBe(300);
  });
});

describe('settling', () => {
  const coins = { a: 100, b: 50, c: 0 };
  it('a good buy earns the difference', () => {
    expect(settle(coins, 'a', 40, 90)).toEqual({ a: 150, b: 50, c: 0 });
  });
  it('a bad buy costs the buyer and pays everyone else', () => {
    expect(settle(coins, 'a', 40, -10)).toEqual({ a: 50, b: 60, c: 10 });
  });
  it('never leaves anyone below zero', () => {
    expect(settle(coins, 'b', 50, -90).b).toBe(0);
  });
  it('breaking even pays nobody, and no sale changes nothing', () => {
    expect(settle(coins, 'a', 30, 30)).toEqual(coins);
    expect(settle(coins, null, 0, 90)).toEqual(coins);
  });
});
