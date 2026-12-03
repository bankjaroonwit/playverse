import type { SeededRng } from '@/core/services';
import type { WordEntry } from './content/words';

/**
 * Word Scramble rules (pure, unit-tested). See README.md.
 * Unscramble words against the clock: tap tiles into order. Longer words and no hints
 * score more; words get longer as you go.
 */
const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('th', { granularity: 'grapheme' })
    : null;

/** Split into letter tiles. Thai keeps vowels/tone marks on their consonant. */
export function tiles(word: string): string[] {
  return segmenter ? [...segmenter.segment(word)].map((s) => s.segment) : [...word];
}

/** Shuffle tiles, never leaving the word in its original order (when that is possible). */
export function scramble(rng: SeededRng, letters: readonly string[]): string[] {
  if (new Set(letters).size < 2) return [...letters];
  for (let i = 0; i < 20; i++) {
    const s = rng.shuffle(letters);
    if (s.join('') !== letters.join('')) return s;
  }
  return [...letters].reverse();
}

/** Extra wrong tiles for the "decoys" modifier, drawn from other words. */
export function decoys(rng: SeededRng, bank: readonly WordEntry[], word: WordEntry, count: number): string[] {
  const pool = bank.filter((w) => w.id !== word.id).flatMap((w) => tiles(w.word));
  return Array.from({ length: count }, () => rng.pick(pool));
}

/**
 * Next word: short words first, then longer ones (by tile count) as you solve more.
 * Words already used this run are skipped.
 */
export function nextWord(
  rng: SeededRng,
  bank: readonly WordEntry[],
  solved: number,
  used: ReadonlySet<string>,
  hardOnly: boolean,
): WordEntry {
  const len = (w: WordEntry) => tiles(w.word).length;
  const max = hardOnly ? 99 : 5 + Math.floor(solved / 2);
  const min = hardOnly ? 6 : 3;
  const fresh = bank.filter((w) => !used.has(w.id));
  const fit = fresh.filter((w) => len(w) >= min && len(w) <= max);
  return rng.pick(fit.length ? fit : fresh.length ? fresh : bank);
}

/** 15 points per tile, halved for each hint used, plus up to 50% bonus for speed. */
export function wordPoints(tileCount: number, hints: number, secondsTaken: number): number {
  const base = 15 * tileCount * Math.pow(0.5, hints);
  const speed = Math.max(0, 1 - secondsTaken / 12) * 0.5;
  return Math.round(base * (1 + speed));
}

export function isSolved(answer: readonly string[], word: string): boolean {
  return answer.join('') === word;
}
