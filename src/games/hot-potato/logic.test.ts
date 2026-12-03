import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { DARES } from './text';
import {
  FUSE_RANGE_MS,
  buildResult,
  makeTask,
  nextHolder,
  rollFuse,
  roundPoints,
  scatter,
  tickInterval,
} from './logic';

describe('hot potato rules', () => {
  it('rolls a fuse inside the chosen range', () => {
    const rng = createRng(4);
    for (const fuse of ['short', 'normal', 'long'] as const) {
      for (let i = 0; i < 50; i++) {
        const f = rollFuse(rng, fuse);
        expect(f).toBeGreaterThanOrEqual(FUSE_RANGE_MS[fuse][0]);
        expect(f).toBeLessThanOrEqual(FUSE_RANGE_MS[fuse][1]);
      }
    }
  });

  it('ticks faster as the fuse burns', () => {
    expect(tickInterval(0, 20_000)).toBe(900);
    expect(tickInterval(10_000, 20_000)).toBeLessThan(900);
    expect(tickInterval(20_000, 20_000)).toBe(180);
    expect(tickInterval(99_000, 20_000)).toBe(180);
  });

  it('makes solvable tasks of every kind', () => {
    const rng = createRng(9);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t = makeTask(rng, i % 2 === 0);
      seen.add(t.kind);
      if (t.kind === 'match') expect(t.options).toContain(t.target);
      if (t.kind === 'math') {
        expect(t.options).toContain(t.answer);
        expect(new Set(t.options).size).toBe(3);
      }
      if (t.kind === 'order') expect(t.positions).toHaveLength(t.count);
    }
    expect(seen.size).toBe(5);
    // A new task never repeats the previous kind when asked to avoid it.
    for (let i = 0; i < 50; i++) expect(makeTask(rng, false, 'tap').kind).not.toBe('tap');
  });

  it('scatters buttons without overlap', () => {
    const pts = scatter(createRng(2), 5);
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        expect(Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.y - pts[j]!.y)).toBeGreaterThan(0.2);
  });

  it('passes around the table in both directions', () => {
    expect(nextHolder(0, 1, 4)).toBe(1);
    expect(nextHolder(3, 1, 4)).toBe(0);
    expect(nextHolder(0, -1, 4)).toBe(3);
  });

  it('scores everyone except the one holding the bomb', () => {
    expect(roundPoints(['a', 'b', 'c'], 'b')).toEqual({ a: 1, b: 0, c: 1 });
    const r = buildResult({ a: 3, b: 1 }, { a: 7, b: 9 });
    expect(r.rankings[0]!.playerId).toBe('a');
    expect(r.stats).toEqual({ passes: 9 });
  });

  it('has harmless dares in both languages', () => {
    expect(DARES.length).toBeGreaterThanOrEqual(20);
    for (const d of DARES) {
      expect(d.th.trim()).not.toBe('');
      expect(d.en.trim()).not.toBe('');
    }
  });
});
