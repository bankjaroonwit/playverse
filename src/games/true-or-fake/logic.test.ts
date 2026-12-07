import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { CATEGORIES, STATEMENTS } from './content';
import { SURE_PENALTY, buildResult, pickStatements, scoreAnswer } from './logic';

describe('statement bank', () => {
  it('has unique ids and full text in both languages', () => {
    expect(new Set(STATEMENTS.map((s) => s.id)).size).toBe(STATEMENTS.length);
    for (const s of STATEMENTS) {
      for (const v of [s.text.th, s.text.en, s.why.th, s.why.en]) expect(v.trim().length).toBeGreaterThan(5);
    }
  });

  it('every category has enough true and fake statements for a 20-question game', () => {
    for (const c of CATEGORIES) {
      const rows = STATEMENTS.filter((s) => s.category === c);
      expect(rows.length).toBeGreaterThanOrEqual(20);
      expect(rows.filter((s) => s.truth).length).toBeGreaterThanOrEqual(8);
      expect(rows.filter((s) => !s.truth).length).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('picking', () => {
  it('takes the requested count from the chosen category', () => {
    const got = pickStatements(createRng(3), STATEMENTS, 10, 'space');
    expect(got).toHaveLength(10);
    expect(got.every((s) => s.category === 'space')).toBe(true);
  });

  it('prefers statements not seen recently', () => {
    const recent = STATEMENTS.slice(0, 100).map((s) => s.id);
    const got = pickStatements(createRng(5), STATEMENTS, 15, 'mix', recent);
    expect(got.every((s) => !recent.includes(s.id))).toBe(true);
  });

  it('never deals all true or all fake', () => {
    const trues = STATEMENTS.filter((s) => s.truth);
    const got = pickStatements(createRng(1), [...trues, STATEMENTS.find((s) => !s.truth)!], 5, 'mix');
    expect(got.some((s) => s.truth)).toBe(true);
    expect(got.some((s) => !s.truth)).toBe(true);
  });
});

describe('scoring', () => {
  it('rewards fast right answers and doubles sure ones', () => {
    expect(scoreAnswer({ correct: true, sure: false, elapsedMs: 0, limitMs: 10000 })).toBe(150);
    expect(scoreAnswer({ correct: true, sure: false, elapsedMs: 10000, limitMs: 10000 })).toBe(100);
    expect(scoreAnswer({ correct: true, sure: true, elapsedMs: 5000, limitMs: 10000 })).toBe(250);
  });

  it('only a sure wrong answer costs points', () => {
    expect(scoreAnswer({ correct: false, sure: false, elapsedMs: 0, limitMs: 10000 })).toBe(0);
    expect(scoreAnswer({ correct: false, sure: true, elapsedMs: 0, limitMs: 10000 })).toBe(-SURE_PENALTY);
  });

  it('ranks the highest total first', () => {
    const r = buildResult({ a: -100, b: 250 }, { a: 0, b: 2 });
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats?.bestCorrect).toBe(2);
  });
});
