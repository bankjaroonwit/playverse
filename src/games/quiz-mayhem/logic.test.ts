import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { CATEGORIES, QUESTIONS } from './content/questions';
import {
  BASE_POINTS,
  SPEED_BONUS,
  buildResult,
  choiceOrders,
  filterBank,
  pickQuestions,
  scoreAnswer,
} from './logic';

describe('content pack', () => {
  it('has unique ids, four parallel choices and a valid answer in both languages', () => {
    const ids = new Set(QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(QUESTIONS.length);
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(200);
    for (const q of QUESTIONS) {
      expect(q.q.th.trim()).not.toBe('');
      expect(q.q.en.trim()).not.toBe('');
      expect(q.choices.th).toHaveLength(4);
      expect(q.choices.en).toHaveLength(4);
      expect(new Set(q.choices.th).size).toBe(4);
      expect(new Set(q.choices.en).size).toBe(4);
      expect([0, 1, 2, 3]).toContain(q.answer);
      expect(CATEGORIES).toContain(q.category);
    }
  });

  it('has plenty of deep questions in every category', () => {
    for (const c of CATEGORIES) {
      expect(QUESTIONS.filter((q) => q.category === c && q.level === 'deep').length).toBeGreaterThanOrEqual(
        20,
      );
    }
  });

  it('filters by category and level, topping up from the category when short', () => {
    const deepSci = filterBank(QUESTIONS, 'science', 'deep', 10);
    expect(deepSci.every((q) => q.category === 'science' && q.level === 'deep')).toBe(true);
    const easyTech = filterBank(QUESTIONS, 'tech', 'easy', 10);
    expect(easyTech.length).toBeGreaterThanOrEqual(10);
    expect(easyTech.every((q) => q.category === 'tech')).toBe(true);
    expect(filterBank(QUESTIONS, 'all', 'mix', 10)).toHaveLength(QUESTIONS.length);
  });
});

describe('quiz rules', () => {
  it('avoids recently asked questions, then brings back the oldest first', () => {
    const recent = QUESTIONS.slice(0, QUESTIONS.length - 5).map((q) => q.id);
    const fresh = new Set(QUESTIONS.slice(-5).map((q) => q.id));
    const picked = pickQuestions(createRng(1), QUESTIONS, 8, recent);
    expect(picked.slice(0, 5).every((q) => fresh.has(q.id))).toBe(true);
    expect(picked.slice(5).map((q) => q.id)).toEqual(recent.slice(0, 3));
  });

  it('picks distinct questions reproducibly', () => {
    const a = pickQuestions(createRng(3), QUESTIONS, 10);
    expect(new Set(a.map((q) => q.id)).size).toBe(10);
    expect(pickQuestions(createRng(3), QUESTIONS, 10)).toEqual(a);
    expect(pickQuestions(createRng(3), QUESTIONS, 999)).toHaveLength(QUESTIONS.length);
  });

  it('gives every player the same order unless shuffle is on', () => {
    const same = choiceOrders(createRng(1), ['a', 'b'], false);
    expect(same.a).toEqual(same.b);
    expect([...same.a!].sort()).toEqual([0, 1, 2, 3]);
    let differs = false;
    const rng = createRng(2);
    for (let i = 0; i < 20 && !differs; i++) {
      const o = choiceOrders(rng, ['a', 'b'], true);
      differs = o.a!.join() !== o.b!.join();
    }
    expect(differs).toBe(true);
  });

  it('scores correctness and speed', () => {
    expect(scoreAnswer({ correct: false, elapsedMs: 0, limitMs: 10000, double: false })).toBe(0);
    expect(scoreAnswer({ correct: true, elapsedMs: 0, limitMs: 10000, double: false })).toBe(
      BASE_POINTS + SPEED_BONUS,
    );
    expect(scoreAnswer({ correct: true, elapsedMs: 5000, limitMs: 10000, double: false })).toBe(125);
    expect(scoreAnswer({ correct: true, elapsedMs: 12000, limitMs: 10000, double: false })).toBe(BASE_POINTS);
    expect(scoreAnswer({ correct: true, elapsedMs: 5000, limitMs: 10000, double: true })).toBe(250);
  });

  it('ranks by points', () => {
    const r = buildResult({ a: 300, b: 450 }, { a: 2, b: 3 });
    expect(r.rankings[0]).toMatchObject({ playerId: 'b', placement: 1 });
    expect(r.stats).toEqual({ bestCorrect: 3 });
  });
});
