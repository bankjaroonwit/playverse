import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { WORDS } from './content/words';
import { decoys, isSolved, nextWord, scramble, tiles, wordPoints } from './logic';

describe('word scramble content', () => {
  it('has enough unique words per language', () => {
    for (const list of [WORDS.th, WORDS.en]) {
      expect(list.length).toBeGreaterThanOrEqual(90);
      expect(new Set(list.map((w) => w.id)).size).toBe(list.length);
      for (const w of list) expect(tiles(w.word).length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('word scramble rules', () => {
  it('keeps Thai vowels and tone marks on their consonant', () => {
    expect(tiles('เครื่องบิน')).toEqual(['เ', 'ค', 'รื่', 'อ', 'ง', 'บิ', 'น']);
    expect(tiles('CAT')).toEqual(['C', 'A', 'T']);
  });

  it('scrambles into a different order using the same tiles', () => {
    const rng = createRng(4);
    const t = tiles('ELEPHANT');
    for (let i = 0; i < 20; i++) {
      const s = scramble(rng, t);
      expect(s.join('')).not.toBe('ELEPHANT');
      expect([...s].sort()).toEqual([...t].sort());
    }
  });

  it('starts short and grows, never repeating in a run', () => {
    const rng = createRng(5);
    const first = nextWord(rng, WORDS.en, 0, new Set(), false);
    expect(tiles(first.word).length).toBeLessThanOrEqual(5);
    const used = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const w = nextWord(rng, WORDS.en, i, used, false);
      expect(used.has(w.id)).toBe(false);
      used.add(w.id);
    }
    const hard = nextWord(rng, WORDS.th, 0, new Set(), true);
    expect(tiles(hard.word).length).toBeGreaterThanOrEqual(6);
  });

  it('scores length, hints and speed; adds decoys', () => {
    expect(wordPoints(6, 0, 12)).toBe(90);
    expect(wordPoints(6, 1, 12)).toBe(45);
    expect(wordPoints(6, 0, 0)).toBe(135);
    expect(decoys(createRng(1), WORDS.en, WORDS.en[0]!, 2)).toHaveLength(2);
    expect(isSolved(['C', 'A', 'T'], 'CAT')).toBe(true);
  });
});
