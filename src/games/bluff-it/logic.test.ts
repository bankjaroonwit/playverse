import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { PROMPTS } from './content/prompts';
import {
  FOOL_POINTS,
  SURE_PENALTY,
  SURE_POINTS,
  VOTE_POINTS,
  buildResult,
  drawSecret,
  scoreTelling,
  totalTellings,
} from './logic';

describe('bluff it content', () => {
  it('has many unique prompts in both languages', () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(PROMPTS.map((p) => p.id)).size).toBe(PROMPTS.length);
    for (const p of PROMPTS) {
      expect(p.th).not.toBe('');
      expect(p.en).not.toBe('');
    }
  });
});

describe('bluff it rules', () => {
  it('draws both secrets, more lies when liar-heavy', () => {
    const rng = createRng(5);
    let lies = 0;
    for (let i = 0; i < 1000; i++) if (drawSecret(rng, false) === 'lie') lies++;
    expect(lies).toBeGreaterThan(400);
    expect(lies).toBeLessThan(600);
    let heavy = 0;
    for (let i = 0; i < 1000; i++) if (drawSecret(rng, true) === 'lie') heavy++;
    expect(heavy).toBeGreaterThan(620);
  });

  it('scores voters and the teller', () => {
    const s = scoreTelling('t', 'lie', {
      a: { guess: 'lie', sure: false },
      b: { guess: 'truth', sure: false },
      c: { guess: 'lie', sure: true },
      d: { guess: 'truth', sure: true },
    });
    expect(s).toEqual({ t: FOOL_POINTS * 2, a: VOTE_POINTS, b: 0, c: SURE_POINTS, d: SURE_PENALTY });
  });

  it('counts tellings and builds the result', () => {
    expect(totalTellings(4, 2)).toBe(8);
    const r = buildResult({ a: 300, b: 100 }, { a: 1, b: 3 });
    expect(r.rankings[0]!.playerId).toBe('a');
    expect(r.stats).toEqual({ fooled: 3 });
  });
});
