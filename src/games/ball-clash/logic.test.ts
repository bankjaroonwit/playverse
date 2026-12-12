import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { BALL_IDS } from './balls';
import { CPU, bracketResult, draftOptions, newBracket, nextMatch, recordWin } from './bracket';
import { Battle, SUDDEN_S } from './sim';

const fight = (a: (typeof BALL_IDS)[number], b: (typeof BALL_IDS)[number], seed: number) => {
  const bt = new Battle(a, b, createRng(seed));
  while (!bt.over && bt.t < 300) bt.update(16);
  return bt;
};

describe('battle sim', () => {
  it('always ends with a winner, and soon after the arena heats up', () => {
    for (const a of BALL_IDS)
      for (const b of BALL_IDS) {
        const bt = fight(a, b, 11);
        expect(bt.winner === 0 || bt.winner === 1).toBe(true);
        expect(bt.f[bt.winner!].hp).toBeGreaterThan(0);
        expect(bt.t).toBeLessThan(SUDDEN_S + 45);
      }
  });

  it('is reproducible from the seed', () => {
    const x = fight('math', 'hook', 5);
    const y = fight('math', 'hook', 5);
    expect([x.winner, x.t, x.f[0].hp]).toEqual([y.winner, y.t, y.f[0].hp]);
  });

  it('keeps balls inside the arena and the roster roughly balanced', () => {
    const wins = Object.fromEntries(BALL_IDS.map((id) => [id, 0]));
    for (const a of BALL_IDS)
      for (const b of BALL_IDS)
        for (let s = 1; s <= 12; s++) {
          const bt = fight(a, b, s * 31 + 7);
          for (const f of bt.f) {
            expect(f.x).toBeGreaterThanOrEqual(f.def.radius - 0.01);
            expect(f.y).toBeLessThanOrEqual(150 - f.def.radius + 0.01);
          }
          wins[bt.winner === 0 ? a : b]!++;
        }
    // Each ball fights 16 × 12 times; nobody should win almost always or almost never.
    for (const id of BALL_IDS) {
      const rate = wins[id]! / (16 * 12);
      expect(rate).toBeGreaterThan(0.3);
      expect(rate).toBeLessThan(0.7);
    }
  });

  it('reports ability events', () => {
    const kinds = new Set<string>();
    for (let s = 1; s <= 6; s++) {
      for (const [a, b] of [
        ['chili', 'turtle'],
        ['rocket', 'ice'],
        ['hook', 'coconut'],
        ['math', 'mosquito'],
      ] as const) {
        const bt = new Battle(a, b, createRng(s));
        while (!bt.over && bt.t < 300) {
          bt.update(16);
          for (const e of bt.drain()) kinds.add(e.kind);
        }
      }
    }
    for (const k of [
      'hit',
      'explode',
      'hide',
      'shockwave',
      'dash',
      'freeze',
      'cast',
      'yank',
      'math',
      'heal',
      'shell-break',
      'ko',
    ])
      expect(kinds).toContain(k);
  });

  it('lets a cheer push your ball, with a cooldown', () => {
    const bt = new Battle('chili', 'coconut', createRng(1));
    const before = bt.f[0].vx;
    expect(bt.cheer(0, bt.f[0].x + 50, bt.f[0].y)).toBe(true);
    expect(bt.f[0].vx).toBeGreaterThan(before);
    expect(bt.cheer(0, 0, 0)).toBe(false);
  });
});

describe('bracket', () => {
  it('plays a best of 3 against the computer when alone', () => {
    const rng = createRng(2);
    let b = newBracket(rng, ['me']);
    expect(b.kind).toBe('series');
    expect(nextMatch(b)!.slice().sort()).toEqual([CPU, 'me'].sort());
    b = recordWin(rng, b, 'me', CPU);
    expect(nextMatch(b)).not.toBeNull();
    b = recordWin(rng, b, 'me', CPU);
    expect(nextMatch(b)).toBeNull();
    expect(b.champion).toBe('me');
    const r = bracketResult(b, {});
    expect(r.rankings.map((x) => x.playerId)).toEqual(['me']);
  });

  it('runs a knockout with byes and ranks by how far you got', () => {
    for (const n of [3, 4, 5, 6, 7, 8]) {
      const rng = createRng(n);
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      let b = newBracket(rng, ids);
      let fights = 0;
      for (let m = nextMatch(b); m; m = nextMatch(b)) {
        expect(m[0]).not.toBe(m[1]);
        b = recordWin(rng, b, m[0], m[1]);
        fights++;
      }
      expect(fights).toBe(n - 1);
      const r = bracketResult(b, {});
      expect(r.rankings).toHaveLength(n);
      expect(r.rankings.filter((x) => x.placement === 1).map((x) => x.playerId)).toEqual([b.champion]);
    }
  });

  it('offers three different balls', () => {
    const o = draftOptions(createRng(4), ['chili']);
    expect(new Set(o).size).toBe(3);
    expect(o).not.toContain('chili');
  });
});
