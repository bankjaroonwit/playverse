import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  FALSE_START_MS,
  FLASH_WINDOW_MS,
  MISS_MS,
  buildResult,
  classifyTap,
  planRound,
  roundWinners,
  summarize,
  type Outcome,
} from './logic';

describe('planRound', () => {
  it('keeps the wait in range and decoys well before GO', () => {
    const rng = createRng(42);
    for (let i = 0; i < 200; i++) {
      const plan = planRound(rng, { decoy: true, flash: false });
      expect(plan.waitMs).toBeGreaterThanOrEqual(1400);
      expect(plan.waitMs).toBeLessThanOrEqual(4000);
      let prevEnd = 0;
      for (const d of plan.decoys) {
        expect(d.atMs).toBeGreaterThanOrEqual(prevEnd);
        expect(d.atMs + d.durationMs).toBeLessThanOrEqual(plan.waitMs - 250);
        prevEnd = d.atMs + d.durationMs;
      }
    }
  });

  it('has no decoys unless the modifier is on, and a short window with flash', () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i++) expect(planRound(rng, { decoy: false, flash: false }).decoys).toEqual([]);
    expect(planRound(rng, { decoy: false, flash: true }).windowMs).toBe(FLASH_WINDOW_MS);
  });

  it('is reproducible from the seed', () => {
    const a = planRound(createRng(9), { decoy: true, flash: false });
    const b = planRound(createRng(9), { decoy: true, flash: false });
    expect(a).toEqual(b);
  });
});

describe('classifyTap', () => {
  it('flags taps before GO as false starts', () => {
    expect(classifyTap(100, null, 1500)).toEqual({ kind: 'false' });
    expect(classifyTap(99, 100, 1500)).toEqual({ kind: 'false' });
  });
  it('measures hits and rejects late taps', () => {
    expect(classifyTap(1234.4, 1000, 1500)).toEqual({ kind: 'hit', ms: 234 });
    expect(classifyTap(2600, 1000, 1500)).toEqual({ kind: 'miss' });
  });
});

describe('scoring', () => {
  const hit = (ms: number): Outcome => ({ kind: 'hit', ms });

  it('averages costs with penalties', () => {
    const s = summarize([hit(200), { kind: 'false' }, { kind: 'miss' }, hit(300)]);
    expect(s.averageMs).toBe(Math.round((200 + FALSE_START_MS + MISS_MS + 300) / 4));
    expect(s).toMatchObject({ bestMs: 200, hits: 2, falseStarts: 1, misses: 1 });
  });

  it('finds the fastest players of a round, including ties', () => {
    expect(roundWinners({ a: hit(250), b: hit(240), c: { kind: 'false' } })).toEqual(['b']);
    expect(roundWinners({ a: hit(240), b: hit(240) })).toEqual(['a', 'b']);
    expect(roundWinners({ a: { kind: 'miss' } })).toEqual([]);
  });

  it('ranks the lowest average first', () => {
    const r = buildResult({
      slow: [hit(400), hit(420)],
      fast: [hit(210), hit(230)],
      jumpy: [{ kind: 'false' }],
    });
    expect(r.lowerIsBetter).toBe(true);
    expect(r.scoreUnit).toBe('ms');
    expect(r.rankings.map((x) => x.playerId)).toEqual(['fast', 'slow', 'jumpy']);
    expect(r.stats).toEqual({ bestMs: 210, falseStarts: 1 });
  });
});
