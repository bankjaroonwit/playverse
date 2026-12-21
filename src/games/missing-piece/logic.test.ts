import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  LEAD,
  NO_MODS,
  PREVIEW_SECONDS,
  TAIL,
  clipPlayingAt,
  gapLength,
  planRound,
  racePoints,
  revealPart,
  timeline,
  turnOrder,
  turnPoints,
  type Mods,
} from './logic';

const ALL: Mods = { shrink: true, wonky: true, reverse: true, noise: true };

describe('round plan', () => {
  it('keeps the hole, the song around it and every clip inside the preview', () => {
    for (let seed = 1; seed < 300; seed++) {
      for (const d of ['easy', 'normal', 'hard'] as const) {
        const plan = planRound(createRng(seed), d, seed % 10, seed % 2 ? ALL : NO_MODS);
        expect(plan.gapAt).toBeGreaterThanOrEqual(LEAD);
        expect(plan.gapAt + plan.gapLen + TAIL).toBeLessThanOrEqual(PREVIEW_SECONDS);
        expect(plan.clips).toHaveLength(4);
        expect(plan.clips[plan.answer]!.from).toBe(plan.gapAt);
        for (const [i, c] of plan.clips.entries()) {
          expect(c.from).toBeGreaterThanOrEqual(0);
          expect(c.from + plan.gapLen).toBeLessThanOrEqual(PREVIEW_SECONDS);
          // Decoys never overlap the hole, so only the answer fits.
          if (i !== plan.answer)
            expect(Math.abs(c.from - plan.gapAt)).toBeGreaterThanOrEqual(plan.gapLen + 0.5);
        }
      }
    }
  });

  it('puts the answer in every slot over many rounds', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed < 60; seed++) seen.add(planRound(createRng(seed), 'normal', 0, NO_MODS).answer);
    expect(seen).toEqual(new Set([0, 1, 2, 3]));
  });

  it('hard decoys come from near the hole', () => {
    for (let seed = 1; seed < 80; seed++) {
      const plan = planRound(createRng(seed), 'hard', 0, NO_MODS);
      const far = plan.clips.filter((c) => Math.abs(c.from - plan.gapAt) > 7.05);
      expect(far.length).toBeLessThanOrEqual(1);
    }
  });

  it('shrinking hole gets shorter each round, never below 0.6 s', () => {
    expect(gapLength('normal', 0, false)).toBe(1.5);
    expect(gapLength('normal', 5, false)).toBe(1.5);
    expect(gapLength('normal', 2, true)).toBe(1.2);
    expect(gapLength('hard', 20, true)).toBe(0.6);
  });

  it('troublemakers change the clips', () => {
    const plain = planRound(createRng(7), 'normal', 0, NO_MODS);
    expect(plain.clips.every((c) => c.rate === 1 && !c.reverse)).toBe(true);
    expect(plain.noise).toEqual([]);
    const wild = planRound(createRng(7), 'normal', 0, ALL);
    expect(wild.clips.some((c) => c.reverse)).toBe(true);
    expect(wild.clips.every((c) => c.rate !== 1)).toBe(true);
    expect(wild.noise).toHaveLength(2);
  });

  it('fits a short preview', () => {
    const plan = planRound(createRng(3), 'easy', 0, NO_MODS, 15);
    expect(plan.gapAt + plan.gapLen + TAIL).toBeLessThanOrEqual(15);
  });
});

describe('timeline', () => {
  const plan = planRound(createRng(11), 'normal', 0, { ...NO_MODS, wonky: true });
  const tl = timeline(plan);

  it('plays the song, leaves a hole, then plays on from after it', () => {
    expect(tl.lead.from + tl.lead.dur).toBeCloseTo(plan.gapAt);
    expect(tl.hole).toEqual({ at: tl.lead.dur, dur: plan.gapLen });
    expect(tl.tail.at).toBeCloseTo(tl.hole.at + plan.gapLen);
    expect(tl.tail.from).toBeCloseTo(plan.gapAt + plan.gapLen);
  });

  it('plays the clips one after another, never overlapping', () => {
    expect(tl.clipsAt).toBeGreaterThan(tl.tail.at + tl.tail.dur);
    for (let i = 1; i < 4; i++) {
      const prev = tl.clips[i - 1]!;
      expect(tl.clips[i]!.at).toBeGreaterThan(prev.at + prev.dur / prev.rate);
    }
    expect(clipPlayingAt(tl, tl.clips[2]!.at + 0.01)).toBe(2);
    expect(clipPlayingAt(tl, tl.clipsAt - 0.1)).toBe(-1);
    expect(tl.end).toBeCloseTo(tl.clips[3]!.at + plan.gapLen / tl.clips[3]!.rate);
  });

  it('reveals the real song straight through the hole', () => {
    const r = revealPart(plan);
    expect(r.from).toBeLessThan(plan.gapAt);
    expect(r.from + r.dur).toBeGreaterThan(plan.gapAt + plan.gapLen);
  });
});

describe('points', () => {
  it('rewards answering fast, without replays, in a streak', () => {
    expect(turnPoints(0, 1, 1)).toBe(15);
    expect(turnPoints(0, 4, 1)).toBe(13);
    expect(turnPoints(0, 9, 1)).toBe(11);
    expect(turnPoints(1, 1, 1)).toBe(12);
    expect(turnPoints(5, 9, 1)).toBe(5);
    expect(turnPoints(0, 1, 3)).toBe(19);
    expect(turnPoints(0, 1, 10)).toBe(21);
  });

  it('same screen pays by order of right answers', () => {
    expect([0, 1, 2, 3, 4].map(racePoints)).toEqual([15, 10, 6, 4, 4]);
  });

  it('pass & play takes turns round by round', () => {
    expect(turnOrder(2, 2)).toEqual([
      { seat: 0, round: 0 },
      { seat: 1, round: 0 },
      { seat: 0, round: 1 },
      { seat: 1, round: 1 },
    ]);
  });
});
