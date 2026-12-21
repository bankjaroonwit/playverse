import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { FREEZE_MS, freezeTimes, shapeLyrics } from './logic';

const NONE = { skip: false, backwards: false, bleep: false };
const text = 'hello darkness my old friend\nI have come to talk';
const words = (t: ReturnType<typeof shapeLyrics>) => t.map((l) => l.map((x) => x.text).join(' '));

describe('lyric troublemakers', () => {
  it('leaves the passage alone without troublemakers', () => {
    const t = shapeLyrics(text, NONE, Math.random);
    expect(words(t)).toEqual(text.split('\n'));
    expect(t.flat().every((x) => x.kind === 'say')).toBe(true);
  });

  it('skip crosses out every other word, across lines', () => {
    const kinds = shapeLyrics(text, { ...NONE, skip: true }, Math.random)
      .flat()
      .map((x) => x.kind);
    expect(kinds).toEqual(Array.from({ length: 10 }, (_, i) => (i % 2 ? 'skip' : 'say')));
  });

  it('backwards reverses lines and the words in them', () => {
    expect(words(shapeLyrics(text, { ...NONE, backwards: true }, Math.random))).toEqual([
      'talk to come have I',
      'friend old my darkness hello',
    ]);
  });

  it('bleep always hides at least one word but never all of them', () => {
    for (let seed = 1; seed < 100; seed++) {
      const rng = createRng(seed);
      const t = shapeLyrics(text, { ...NONE, bleep: true }, () => rng.next()).flat();
      const bleeps = t.filter((x) => x.kind === 'bleep').length;
      expect(bleeps).toBeGreaterThan(0);
      expect(bleeps).toBeLessThan(t.length);
    }
    // A one-word passage stays sayable.
    expect(shapeLyrics('hey', { ...NONE, bleep: true }, () => 0).flat()[0]!.kind).toBe('say');
  });

  it('works with Thai phrases and blank lines', () => {
    const t = shapeLyrics('ฉันรักเธอ มากมาย\n\n  เธอรู้ไหม  ', { ...NONE, skip: true }, Math.random);
    expect(words(t)).toEqual(['ฉันรักเธอ มากมาย', 'เธอรู้ไหม']);
    expect(t.flat().map((x) => x.kind)).toEqual(['say', 'skip', 'say']);
  });

  it('freezes land inside the round, apart, and end before time runs out', () => {
    for (const limit of [30_000, 45_000, 60_000]) {
      for (let seed = 1; seed < 50; seed++) {
        const rng = createRng(seed);
        const times = freezeTimes(limit, () => rng.next());
        expect(times.length).toBe(limit >= 45_000 ? 2 : 1);
        for (const at of times) {
          expect(at).toBeGreaterThanOrEqual(4000);
          expect(at + FREEZE_MS).toBeLessThan(limit);
        }
        if (times.length === 2) expect(times[1]! - times[0]!).toBeGreaterThan(FREEZE_MS);
      }
    }
  });
});
