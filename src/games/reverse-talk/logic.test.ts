import { describe, expect, it } from 'vitest';
import { backwards, mixDown, peaks, pointsFor, rolesFor, tidy } from './logic';
import { CATEGORIES, WORDS } from './words';

const RATE = 8000;
/** Silence, a tone, silence. */
const say = (before: number, voice: number, after: number, volume = 0.3) => {
  const n = (s: number) => Math.round(s * RATE);
  const samples = new Float32Array(n(before) + n(voice) + n(after));
  for (let i = 0; i < n(voice); i++) samples[n(before) + i] = volume * Math.sin(i * 0.5);
  return { samples, rate: RATE };
};

describe('reverse talk', () => {
  it('plays a clip back to front, and front to back again', () => {
    const clip = { samples: Float32Array.from([0.1, 0.2, 0.3]), rate: RATE };
    expect([...backwards(clip).samples]).toEqual([...Float32Array.from([0.3, 0.2, 0.1])]);
    expect(backwards(backwards(clip))).toEqual(clip);
    expect(clip.samples[0]).toBeCloseTo(0.1); // the original is untouched
  });

  it('cuts the silence around a voice and makes it loud', () => {
    const t = tidy(say(1, 0.6, 1.5))!;
    expect(t.samples.length / RATE).toBeGreaterThan(0.6);
    expect(t.samples.length / RATE).toBeLessThan(0.85);
    expect(Math.max(...t.samples)).toBeGreaterThan(0.9);
    expect(Math.max(...tidy(say(0, 1, 0, 1))!.samples)).toBeLessThanOrEqual(1);
  });

  it('rejects silence, hiss, a click and an empty recording', () => {
    expect(tidy(say(1, 0, 1))).toBeNull();
    expect(tidy(say(0, 1, 0, 0.005))).toBeNull();
    expect(tidy(say(1, 0.03, 1))).toBeNull();
    expect(tidy({ samples: new Float32Array(0), rate: RATE })).toBeNull();
  });

  it('mixes stereo down and draws bars', () => {
    expect([...mixDown([Float32Array.from([1, 0]), Float32Array.from([0, 0.5])])]).toEqual([0.5, 0.25]);
    expect(peaks({ samples: Float32Array.from([0, 0.5, -1, 0]), rate: RATE }, 2)).toEqual([0.5, 1]);
  });

  it('pays less for each extra listen but never under 40', () => {
    expect([0, 1, 2, 3, 4, 9].map(pointsFor)).toEqual([100, 100, 80, 60, 40, 40]);
  });

  it('gives everyone a turn to speak', () => {
    const p = ['a', 'b', 'c'];
    expect([0, 1, 2, 3].map((n) => rolesFor(p, n).speaker)).toEqual(['a', 'b', 'c', 'a']);
    expect(rolesFor(p, 1).guessers).toEqual(['c', 'a']);
  });

  it('has plenty of different words in every category', () => {
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
    for (const lang of ['th', 'en'] as const)
      expect(new Set(WORDS.map((w) => w[lang])).size, lang).toBe(WORDS.length);
    for (const c of CATEGORIES) expect(WORDS.filter((w) => w.cat === c).length).toBeGreaterThanOrEqual(30);
    expect(WORDS.every((w) => w.th.trim() === w.th && w.th && w.en.trim() === w.en && w.en)).toBe(true);
  });
});
