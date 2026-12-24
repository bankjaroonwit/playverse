import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  LIE_WITHIN,
  RULES,
  SHIFT_AFTER,
  TRIES,
  allCodes,
  answer,
  codeAt,
  compare,
  falseClue,
  isOpen,
  makeSafe,
  narrow,
  pointsFor,
  rankOf,
  type Code,
  type Difficulty,
  type Safe,
} from './logic';

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
const HONEST = { liar: false, shift: false };

/** A patient player: always guess something that fits every clue so far. */
function play(safe: Safe, seed: number): number {
  const rng = createRng(seed);
  let codes: Code[] = allCodes(safe.rules);
  for (let i = 0; i < TRIES; i++) {
    expect(codes.length).toBeGreaterThan(0);
    const guess = codeAt({ code: rng.pick(codes), shifts: safe.shifts }, i);
    const clue = answer(safe, guess, i);
    if (isOpen(safe, clue)) return i + 1;
    codes = narrow(codes, safe.shifts, guess, clue, i);
  }
  return Infinity;
}

describe('safe cracker', () => {
  it('counts gems in place and out of place, repeats included', () => {
    expect(compare([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ exact: 4, near: 0 });
    expect(compare([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ exact: 0, near: 4 });
    expect(compare([0, 0, 1, 1], [0, 1, 0, 0])).toEqual({ exact: 1, near: 2 });
    expect(compare([0, 1, 2, 3], [0, 0, 0, 0])).toEqual({ exact: 1, near: 0 });
    expect(compare([1, 0, 0, 2], [0, 1, 1, 1])).toEqual({ exact: 0, near: 2 });
    expect(compare([4, 5, 4, 5], [0, 1, 2, 3])).toEqual({ exact: 0, near: 0 });
  });

  it('is fair: clues are the same either way round and never exceed the slots', () => {
    const rng = createRng(9);
    for (let k = 0; k < 2000; k++) {
      const a = Array.from({ length: 5 }, () => rng.int(0, 7));
      const b = Array.from({ length: 5 }, () => rng.int(0, 7));
      const c = compare(a, b);
      expect(compare(b, a)).toEqual(c);
      expect(c.exact + c.near).toBeLessThanOrEqual(5);
      expect(c.exact === 4 && c.near === 1).toBe(false);
    }
  });

  it('makes codes that follow the rules, the same for the same seed', () => {
    for (const d of LEVELS)
      for (let seed = 0; seed < 200; seed++) {
        const s = makeSafe(createRng(seed), d, HONEST);
        expect(s.code).toHaveLength(RULES[d].slots);
        expect(s.code.every((g) => g >= 0 && g < RULES[d].gems)).toBe(true);
        if (!RULES[d].repeats) expect(new Set(s.code).size).toBe(s.code.length);
        expect(makeSafe(createRng(seed), d, HONEST)).toEqual(s);
      }
    expect(allCodes(RULES.easy)).toHaveLength(360);
    expect(allCodes(RULES.normal)).toHaveLength(1296);
    expect(allCodes(RULES.hard)).toHaveLength(32768);
  });

  it('can be opened by logic within the guesses, on every level', () => {
    for (const d of LEVELS)
      for (let seed = 0; seed < (d === 'hard' ? 12 : 60); seed++)
        expect(play(makeSafe(createRng(seed), d, HONEST), seed + 500)).toBeLessThanOrEqual(TRIES);
  });

  it('a sliding code moves one slot right after the fourth guess and can still be worked out', () => {
    const s = { ...makeSafe(createRng(1), 'easy', { liar: false, shift: true }), code: [0, 1, 2, 3] };
    expect(codeAt(s, SHIFT_AFTER - 1)).toEqual([0, 1, 2, 3]);
    expect(codeAt(s, SHIFT_AFTER)).toEqual([3, 0, 1, 2]);
    expect(isOpen(s, answer(s, [3, 0, 1, 2], SHIFT_AFTER))).toBe(true);
    for (let seed = 0; seed < 60; seed++)
      expect(
        play(makeSafe(createRng(seed), 'normal', { liar: false, shift: true }), seed + 90),
      ).toBeLessThanOrEqual(TRIES);
  });

  it('a lying safe tells exactly one possible-looking lie and still opens for the right code', () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = makeSafe(createRng(seed), seed % 2 ? 'normal' : 'hard', { liar: true, shift: false });
      const rng = createRng(seed + 1);
      let lies = 0;
      for (let i = 0; i < TRIES; i++) {
        const guess = Array.from({ length: s.rules.slots }, () => rng.int(0, s.rules.gems - 1));
        const truth = compare(s.code, guess);
        if (truth.exact === s.rules.slots) continue;
        const said = answer(s, guess, i);
        expect(isOpen(s, said)).toBe(false);
        if (said.exact !== truth.exact || said.near !== truth.near) {
          lies++;
          expect(i).toBeLessThan(LIE_WITHIN);
        }
        expect(isOpen(s, answer(s, s.code, i))).toBe(true);
      }
      expect(lies).toBe(1);
    }
  });

  it('never runs out of believable lies', () => {
    for (const slots of [4, 5])
      for (let exact = 0; exact < slots; exact++)
        for (let near = 0; exact + near <= slots; near++)
          for (let pick = 0; pick < 6; pick++) {
            const f = falseClue({ exact, near }, slots, pick);
            expect(f).toBeDefined();
            expect(f.exact === exact && f.near === near).toBe(false);
            expect(f.exact).toBeLessThan(slots);
            expect(f.exact + f.near).toBeLessThanOrEqual(slots);
          }
  });

  it('pays more for fewer guesses, always more for opening than for failing', () => {
    expect(pointsFor(true, 1, 4, 1)).toBe(100 + 540 + 50);
    for (let used = 2; used <= TRIES; used++)
      expect(pointsFor(true, used, 4, 1)).toBeLessThan(pointsFor(true, used - 1, 4, 0) + 1);
    expect(pointsFor(true, TRIES, 4, 0)).toBeGreaterThan(pointsFor(false, TRIES, 4, 0));
    expect([1, 3, 4, 5, 7, 8, 10].map(rankOf)).toEqual([0, 0, 1, 1, 2, 3, 3]);
  });
});
