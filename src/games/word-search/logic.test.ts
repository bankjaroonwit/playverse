import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { tiles } from '../_shared/graphemes';
import { WORDS } from '../word-scramble/content/words';
import {
  EASY_DIRS,
  HARD_DIRS,
  buildGrid,
  clearBonus,
  lineCells,
  matchWord,
  snapEnd,
  wordPoints,
} from './logic';

const read = (letters: string[][], cells: readonly (readonly [number, number])[]) =>
  cells.map(([r, c]) => letters[r]![c]).join('');

describe('word search grid', () => {
  it('hides every word along a straight line and fills the rest', () => {
    const words = ['CAT', 'DOG', 'BIRD', 'FISH', 'HORSE', 'MOUSE'].map((w) => [...w]);
    for (let seed = 1; seed <= 30; seed++) {
      const g = buildGrid(createRng(seed), words, 8, EASY_DIRS, ['X', 'Y', 'Z']);
      expect(g.placed).toHaveLength(words.length);
      for (const p of g.placed) {
        expect(read(g.letters, p.cells)).toBe(words[p.word]!.join(''));
        const line = lineCells(p.cells[0]!, p.cells[p.cells.length - 1]!);
        expect(line).toEqual(p.cells);
      }
      expect(g.letters.flat().every((ch) => ch.length > 0)).toBe(true);
    }
  });

  it('easy grids never run backwards or upwards-left', () => {
    const words = ['ALPHA', 'BRAVO', 'DELTA'].map((w) => [...w]);
    for (let seed = 1; seed <= 30; seed++) {
      const g = buildGrid(createRng(seed), words, 7, EASY_DIRS, ['Q']);
      for (const p of g.placed) {
        const dr = p.cells[1]![0] - p.cells[0]![0];
        const dc = p.cells[1]![1] - p.cells[0]![1];
        expect(dc).toBeGreaterThanOrEqual(0); // never right-to-left
        if (dc === 0) expect(dr).toBe(1); // straight columns read downwards
      }
    }
  });

  it('places Thai words by grapheme cluster', () => {
    const bank = WORDS.th.filter((w) => w.category === 'สัตว์').slice(0, 8);
    const words = bank.map((w) => tiles(w.word));
    const g = buildGrid(createRng(5), words, 10, HARD_DIRS, words.flat());
    expect(g.placed.length).toBe(words.length);
    for (const p of g.placed) expect(read(g.letters, p.cells)).toBe(bank[p.word]!.word);
  });

  it('skips words longer than the grid', () => {
    const g = buildGrid(createRng(1), [[...'TOOLONGWORD'], [...'OK']], 5, EASY_DIRS, ['A']);
    expect(g.placed.map((p) => p.word)).toEqual([1]);
  });
});

describe('word search dragging', () => {
  it('straight lines only', () => {
    expect(lineCells([0, 0], [0, 3])).toHaveLength(4);
    expect(lineCells([3, 3], [0, 0])).toEqual([
      [3, 3],
      [2, 2],
      [1, 1],
      [0, 0],
    ]);
    expect(lineCells([0, 0], [1, 2])).toBeNull();
  });

  it('snaps a wobbly drag onto the nearest line, inside the grid', () => {
    expect(snapEnd([0, 0], 3, 4, 8)).toEqual([4, 4]); // close to the diagonal
    expect(snapEnd([2, 2], 2, 7, 8)).toEqual([2, 7]);
    expect(snapEnd([2, 2], 3, 7, 8)).toEqual([2, 7]); // mostly horizontal
    expect(snapEnd([6, 6], 7, 9, 8)).toEqual([6, 7]); // horizontal, clipped at the edge
    expect(snapEnd([5, 5], 9, 9, 8)).toEqual([7, 7]); // diagonal, clipped
    expect(snapEnd([1, 1], 1, 1, 8)).toEqual([1, 1]);
  });

  it('matches a word read either way, once', () => {
    const letters = [[...'XCATX'], [...'XXXXX']];
    const words = [[...'CAT'], [...'DOG']];
    const sel = lineCells([0, 1], [0, 3])!;
    expect(matchWord(letters, sel, words, new Set(), [0, 1])).toBe(0);
    expect(matchWord(letters, [...sel].reverse(), words, new Set(), [0, 1])).toBe(0);
    expect(matchWord(letters, sel, words, new Set([0]), [0, 1])).toBe(-1);
    expect(matchWord(letters, lineCells([0, 0], [0, 2])!, words, new Set(), [0, 1])).toBe(-1);
  });

  it('points', () => {
    expect(wordPoints(4)).toBe(40);
    expect(clearBonus(10_500)).toBe(33);
    expect(clearBonus(-5)).toBe(0);
  });
});
