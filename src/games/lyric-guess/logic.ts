/**
 * Lyric Guess troublemakers that change what the DJ reads. Pure, unit-tested.
 * Lyrics are split on spaces: English gives words, Thai (no spaces between words)
 * gives phrases, which is the natural unit to say or skip in Thai anyway.
 */

export interface LyricMods {
  /** "Skip it": every other word (or phrase) is crossed out, say only the rest. */
  skip: boolean;
  /** "Backwards": read the lines, and the words in them, from the end. */
  backwards: boolean;
  /** "Bleep": some words are blacked out, say "beep" instead. */
  bleep: boolean;
}

export type TokenKind = 'say' | 'skip' | 'bleep';

export interface Token {
  text: string;
  kind: TokenKind;
}

/**
 * The passage as the DJ must deliver it. `rand` returns 0 ≤ x < 1 (seeded in the game),
 * so a passage always comes out the same for the same draw.
 */
export function shapeLyrics(passage: string, mods: LyricMods, rand: () => number): Token[][] {
  let lines = passage
    .split('\n')
    .map((l) => l.trim().split(/\s+/).filter(Boolean))
    .filter((l) => l.length);
  if (mods.backwards) lines = lines.map((l) => [...l].reverse()).reverse();
  let n = 0;
  const out = lines.map((line) =>
    line.map((text): Token => {
      const i = n++;
      if (mods.skip && i % 2 === 1) return { text, kind: 'skip' };
      if (mods.bleep && rand() < 0.3) return { text, kind: 'bleep' };
      return { text, kind: 'say' };
    }),
  );
  // Bleep always bleeps something, but never everything the DJ may say.
  if (mods.bleep) {
    const said = out.flat().filter((t) => t.kind !== 'skip');
    const bleeped = said.filter((t) => t.kind === 'bleep');
    if (!bleeped.length && said.length > 1) said[Math.floor(rand() * said.length)]!.kind = 'bleep';
    if (bleeped.length && bleeped.length === said.length) bleeped[0]!.kind = 'say';
  }
  return out;
}

/** Troublemaker "Freeze!": when the DJ must go silent during a round, in ms from its start. */
export function freezeTimes(limitMs: number, rand: () => number): number[] {
  const count = limitMs >= 45_000 ? 2 : 1;
  const out: number[] = [];
  const span = limitMs - 8000;
  for (let k = 0; k < count; k++) {
    const lo = 4000 + (span * k) / count;
    out.push(Math.round(lo + rand() * (span / count - 3000)));
  }
  return out;
}

/** How long a freeze lasts. */
export const FREEZE_MS = 2500;
