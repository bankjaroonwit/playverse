import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { answerPoints, derange, kindsAt, makePuzzle, puzzleTime, type Card, type Puzzle } from './logic';

/** Independent checker: which cards satisfy the puzzle's rule? */
function satisfying(p: Puzzle): number[] {
  const idx = (f: (c: Card, i: number) => boolean) =>
    p.cards.map((c, i) => (f(c, i) ? i : -1)).filter((i) => i >= 0);
  const count = <T>(vals: T[], v: T) => vals.filter((x) => x === v).length;
  switch (p.kind) {
    case 'color': {
      const target = p.cards[p.answer]!.color;
      return idx((c) => c.color === target);
    }
    case 'not': {
      const colors = p.cards.map((c) => c.color);
      return idx((c) => count(colors, c.color) === 1);
    }
    case 'max':
      return idx((c) => c.num === Math.max(...p.cards.map((x) => x.num)));
    case 'min':
      return idx((c) => c.num === Math.min(...p.cards.map((x) => x.num)));
    case 'even':
      return idx((c) => c.num % 2 === 0);
    case 'odd': {
      const shapes = p.cards.map((c) => c.shape);
      return idx((c) => count(shapes, c.shape) === 1);
    }
    case 'stroop': {
      const ink = p.cards[p.answer]!.color;
      return idx((c) => c.color === ink);
    }
    case 'wait':
      return [];
  }
}

describe('logic trap puzzles', () => {
  it('always have exactly one right answer (or none for "don\'t tap")', () => {
    const rng = createRng(11);
    for (let i = 0; i < 2000; i++) {
      const p = makePuzzle(rng, i % 2 ? 'th' : 'en', (i % 40) * 1000, { liars: i % 3 === 0 });
      expect(p.cards).toHaveLength(4);
      expect(p.text.length).toBeGreaterThan(3);
      const ok = satisfying(p);
      if (p.kind === 'wait') expect(p.answer).toBe(-1);
      else expect(ok).toEqual([p.answer]);
      if (p.kind === 'stroop') for (const c of p.cards) expect(c.word).not.toBe(c.color);
      if (p.hint !== null) expect(p.hint).toBeGreaterThanOrEqual(0);
    }
  });

  it('liars modifier hints always point at a wrong card', () => {
    const rng = createRng(12);
    let hints = 0;
    for (let i = 0; i < 500; i++) {
      const p = makePuzzle(rng, 'en', 20_000, { liars: true });
      if (p.hint === null) continue;
      hints++;
      expect(p.hint).not.toBe(p.answer);
    }
    expect(hints).toBeGreaterThan(100);
  });

  it('unlocks tricks over time and speeds up', () => {
    expect(kindsAt(0)).not.toContain('stroop');
    expect(kindsAt(0)).not.toContain('wait');
    expect(kindsAt(12_000)).toContain('wait');
    expect(puzzleTime(0, false)).toBe(4500);
    expect(puzzleTime(999_999, false)).toBe(2400);
    expect(puzzleTime(0, true)).toBeLessThan(4500);
  });

  it('deranges and scores', () => {
    const rng = createRng(2);
    for (let i = 0; i < 50; i++) {
      const d = derange(rng, [1, 2, 3, 4]);
      d.forEach((x, k) => expect(x).not.toBe(k + 1));
    }
    expect(answerPoints(true, 1, 0)).toBe(160);
    expect(answerPoints(true, 0, 5)).toBe(150);
    expect(answerPoints(true, 0, 50)).toBe(200);
    expect(answerPoints(false, 1, 9)).toBe(-50);
  });
});
