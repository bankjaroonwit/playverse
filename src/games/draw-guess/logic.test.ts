import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { WORDS } from './content/words';
import { buildResult, fadeAlpha, guessPoints, totalTurns, wordChoices } from './logic';

describe('word pack', () => {
  it('has unique ids, both languages and enough words of each level', () => {
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
    expect(new Set(WORDS.map((w) => w.th)).size).toBe(WORDS.length);
    for (const w of WORDS) {
      expect(w.th.trim()).not.toBe('');
      expect(w.en.trim()).not.toBe('');
    }
    expect(WORDS.filter((w) => w.level === 1).length).toBeGreaterThanOrEqual(100);
    expect(WORDS.filter((w) => w.level === 2).length).toBeGreaterThanOrEqual(100);
  });
});

describe('draw & guess rules', () => {
  it('offers one easy and one hard unused word', () => {
    const rng = createRng(5);
    const used = new Set<string>();
    for (let i = 0; i < 16; i++) {
      const [easy, hard] = wordChoices(rng, WORDS, used);
      expect(easy.level).toBe(1);
      expect(hard.level).toBe(2);
      expect(used.has(easy.id) || used.has(hard.id)).toBe(false);
      used.add(easy.id);
      used.add(hard.id);
    }
  });

  it('still offers words when the pack is exhausted', () => {
    const all = new Set(WORDS.map((w) => w.id));
    const [easy, hard] = wordChoices(createRng(1), WORDS, all);
    expect(easy.level).toBe(1);
    expect(hard.level).toBe(2);
  });

  it('rewards fast guesses and hard words', () => {
    expect(guessPoints(60000, 60000, false)).toEqual({ guesser: 200, drawer: 100 });
    expect(guessPoints(0, 60000, false)).toEqual({ guesser: 100, drawer: 50 });
    expect(guessPoints(30000, 60000, true)).toEqual({ guesser: 225, drawer: 113 });
  });

  it('counts turns and ranks by points', () => {
    expect(totalTurns(4, 2)).toBe(8);
    const r = buildResult({ a: 100, b: 300 }, 3);
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats).toEqual({ wordsGuessed: 3 });
  });

  it('fades strokes in the second half of their life', () => {
    expect(fadeAlpha(1000, 4000)).toBe(1);
    expect(fadeAlpha(3000, 4000)).toBeCloseTo(0.5);
    expect(fadeAlpha(5000, 4000)).toBe(0);
  });
});
