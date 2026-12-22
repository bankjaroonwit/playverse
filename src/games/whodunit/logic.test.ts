import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CLUES,
  KEYS,
  SUSPECTS,
  VALUES,
  fits,
  levelOf,
  makeCase,
  possible,
  raceShown,
  speedBonus,
  worth,
  type Level,
  type Mods,
} from './logic';
import { TEXT } from './text';

const NONE: Mods = { liar: false, disguise: false };
const ALL_MODS: Mods[] = [
  NONE,
  { liar: true, disguise: false },
  { liar: false, disguise: true },
  { liar: true, disguise: true },
];
const LEVELS: Level[] = [0, 1, 2];
const each = (seeds: number, fn: (c: ReturnType<typeof makeCase>, m: Mods, l: Level) => void) => {
  for (const m of ALL_MODS)
    for (const l of LEVELS) for (let s = 1; s <= seeds; s++) fn(makeCase(createRng(s), l, m), m, l);
};

describe('whodunit: cases', { timeout: 60_000 }, () => {
  it('has 12 different faces, 6 clues, and each feature used once', () => {
    each(40, (c) => {
      expect(c.suspects).toHaveLength(SUSPECTS);
      expect(new Set(c.suspects.map((s) => KEYS.map((k) => s[k]).join())).size).toBe(SUSPECTS);
      expect(c.clues).toHaveLength(CLUES);
      expect(new Set(c.clues.map((x) => x.key)).size).toBe(CLUES);
    });
  });

  it('always leaves exactly the culprit once every clue is open', () => {
    each(80, (c, m) => expect(possible(c, CLUES, m)).toEqual([c.culprit]));
  });

  it('never rules the culprit out on the way there', () => {
    each(40, (c, m) => {
      for (let n = c.start; n <= CLUES; n++) expect(possible(c, n, m)).toContain(c.culprit);
    });
  });

  it('tells the truth unless the witness lies or the culprit is in disguise', () => {
    each(40, (c, m) => {
      const bad = c.suspects[c.culprit]!;
      const wrong = c.clues.filter((x) => !fits(bad, x));
      expect(wrong.filter((x) => !x.shaky)).toHaveLength(m.liar ? 1 : 0);
      expect(wrong.filter((x) => !x.shaky).every((x) => x.lie)).toBe(true);
      expect(c.clues.some((x) => x.shaky)).toBe(m.disguise);
      expect(wrong.filter((x) => x.shaky).length > 0).toBe(m.disguise);
      expect(c.changed.length > 0).toBe(m.disguise);
      for (const x of c.clues.filter((y) => y.key === 'hat' || y.key === 'glasses'))
        expect(!!x.shaky).toBe(m.disguise);
    });
  });

  it('is equally hard for every player in a round', () => {
    for (const m of ALL_MODS.filter((x) => !x.liar))
      for (const l of LEVELS) {
        const shapes = new Set<string>();
        for (let s = 1; s <= 60; s++) {
          const c = makeCase(createRng(s), l, m);
          // With a disguise the first two clues are open together, in either order.
          shapes.add([2, 3, 4, 5, 6].map((n) => possible(c, n, m).length).join());
        }
        expect([...shapes]).toHaveLength(1);
      }
  });

  it('keeps lying-witness cases close to each other too', () => {
    for (const m of ALL_MODS.filter((x) => x.liar))
      for (const l of LEVELS) {
        const at5 = Array.from(
          { length: 60 },
          (_, s) => possible(makeCase(createRng(s + 1), l, m), 5, m).length,
        );
        expect(Math.max(...at5)).toBeLessThanOrEqual(5);
      }
  });

  it('has words for every clue in both languages', () => {
    for (const t of Object.values(TEXT)) {
      for (const key of KEYS)
        for (const value of VALUES[key])
          for (const not of VALUES[key].length > 2 && key !== 'hairColor' ? [false, true] : [false])
            expect(t.clue({ key, value, not })).toBeTruthy();
    }
    expect(TEXT.th.crimes).toHaveLength(TEXT.en.crimes.length);
  });
});

describe('whodunit: points and levels', () => {
  it('pays 600 at the start and 100 less per extra clue', () => {
    expect(worth({ start: 1 }, 1)).toBe(600);
    expect(worth({ start: 1 }, 6)).toBe(100);
    expect(worth({ start: 3 }, 3)).toBe(600);
    expect(worth({ start: 3 }, 6)).toBe(300);
  });

  it('adds at most 50 for speed', () => {
    expect(speedBonus(60_000, 60_000)).toBe(50);
    expect(speedBonus(30_000, 60_000)).toBe(25);
    expect(speedBonus(-5, 60_000)).toBe(0);
  });

  it('opens race clues one by one and leaves time after the last', () => {
    for (const start of [1, 2, 3]) {
      expect(raceShown(0, 60_000, start)).toBe(start);
      const seen = Array.from({ length: 601 }, (_, i) => raceShown(i * 100, 60_000, start));
      expect([...new Set(seen)]).toEqual(Array.from({ length: CLUES - start + 1 }, (_, i) => start + i));
      const last = seen.indexOf(CLUES) * 100;
      expect(60_000 - last).toBeGreaterThan(15_000);
    }
  });

  it('gets harder through the session', () => {
    expect([0, 1, 2].map((r) => levelOf(r, 3))).toEqual([0, 1, 2]);
    expect([0, 1, 2, 3, 4].map((r) => levelOf(r, 5))).toEqual([0, 0, 1, 1, 2]);
    expect(levelOf(9, 10)).toBe(2);
  });

  it('builds a full session quickly (8 players, 10 cases)', () => {
    for (const m of ALL_MODS) {
      const rng = createRng(5);
      const t = performance.now();
      for (let i = 0; i < 80; i++) makeCase(rng, levelOf(Math.floor(i / 8), 10), m);
      expect(performance.now() - t).toBeLessThan(8000);
    }
  });
});
