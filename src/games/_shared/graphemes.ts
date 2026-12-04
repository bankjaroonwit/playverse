const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('th', { granularity: 'grapheme' })
    : null;

/** Split into letter tiles. Thai keeps vowels/tone marks on their consonant. */
export function tiles(word: string): string[] {
  return segmenter ? [...segmenter.segment(word)].map((s) => s.segment) : [...word];
}
