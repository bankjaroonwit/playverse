import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { WORDS } from '../word-scramble/content/words';
import { EXTRA } from './content/extra';
import {
  buildResult,
  categories,
  displayWord,
  makeDeck,
  readTilt,
  tiltZone,
  totalTurns,
  uniqueWords,
  wordSize,
  type Card,
} from './logic';

describe('tilt reading', () => {
  it('upright is about 90; screen to the floor is down, to the ceiling is up', () => {
    expect(tiltZone(90)).toBe('upright');
    expect(tiltZone(105)).toBe('upright');
    expect(tiltZone(150)).toBe('down');
    expect(tiltZone(-170)).toBe('down'); // past face-down wraps to negative
    expect(tiltZone(30)).toBe('up');
    expect(tiltZone(-10)).toBe('up');
    expect(tiltZone(125)).toBe('between');
  });

  it('a tip counts once, and only after coming back upright', () => {
    let s = readTilt(false, 160);
    expect(s).toEqual({ armed: false, action: null }); // not upright yet
    s = readTilt(s.armed, 92);
    expect(s).toEqual({ armed: true, action: null });
    s = readTilt(s.armed, 160);
    expect(s.action).toBe('correct');
    s = readTilt(s.armed, 170);
    expect(s.action).toBeNull(); // still tipped
    s = readTilt(s.armed, 120); // half way back is not enough
    expect(s).toEqual({ armed: false, action: null });
    s = readTilt(readTilt(s.armed, 88).armed, 20);
    expect(s.action).toBe('skip');
    expect(readTilt(true, null)).toEqual({ armed: true, action: null });
    expect(readTilt(true, Number.NaN)).toEqual({ armed: true, action: null });
  });
});

describe('decks', () => {
  const bank: Card[] = [
    { id: 'a', category: 'X', word: 'A' },
    { id: 'b', category: 'X', word: 'B' },
    { id: 'c', category: 'Y', word: 'C' },
    { id: 'd', category: 'X', word: 'D' },
  ];

  it('one category, recent words last', () => {
    const deck = makeDeck(createRng(1), bank, 'X', new Set(['a']));
    expect(deck).toHaveLength(3);
    expect(deck.every((c) => c.category === 'X')).toBe(true);
    expect(deck[2]!.id).toBe('a');
    expect(makeDeck(createRng(1), bank, null, new Set())).toHaveLength(4);
    expect(categories(bank)).toEqual(['X', 'Y']);
    const twice = [...bank, { id: 'e', category: 'Y', word: 'a' }];
    expect(uniqueWords(twice).map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('every category has plenty of words in both languages', () => {
    for (const lang of ['th', 'en'] as const) {
      const both = [...WORDS[lang], ...EXTRA[lang]];
      expect(new Set(both.map((c) => c.id)).size).toBe(both.length);
      const all = uniqueWords(both);
      for (const cat of categories(all))
        expect(all.filter((c) => c.category === cat).length, cat).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('display and scoring', () => {
  it('shows capital-letter words in sentence case, others as they are', () => {
    expect(displayWord('ELEPHANT')).toBe('Elephant');
    expect(displayWord('Brushing teeth')).toBe('Brushing teeth');
    expect(displayWord('ช้าง')).toBe('ช้าง');
    expect(wordSize('ช้าง')).toBeGreaterThan(wordSize('Blowing up a balloon'));
  });

  it('everyone guesses the same number of times; most words wins', () => {
    expect(totalTurns(3, 2)).toBe(6);
    const r = buildResult({ a: 4, b: 7 }, 11);
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats).toEqual({ wordsGuessed: 11 });
  });
});
