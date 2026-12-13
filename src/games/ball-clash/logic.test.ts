import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { BALL_IDS } from './balls';
import { CPU, bracketResult, draftOptions, newBracket, nextMatch, recordWin } from './bracket';
import { Battle, SUDDEN_S } from './sim';

const fight = (a: (typeof BALL_IDS)[number], b: (typeof BALL_IDS)[number], seed: number) => {
  const bt = new Battle(a, b, createRng(seed));
  bt.launch(bt.autoAim(0), bt.autoAim(1));
  while (!bt.over && bt.t < 300) bt.update(16);
  return bt;
};

describe('battle sim', () => {
  it('waits for the aim, then launches each ball the way it was aimed', () => {
    const bt = new Battle('chili', 'ice', createRng(3));
    const start = [bt.f[0].x, bt.f[0].y];
    bt.update(500);
    expect([bt.f[0].x, bt.f[0].y]).toEqual(start);
    expect(bt.t).toBe(0);
    bt.launch(0, Math.PI / 2);
    expect(bt.f[0].vx).toBeGreaterThan(0);
    expect(Math.abs(bt.f[0].vy)).toBeLessThan(1e-9);
    expect(bt.f[1].vy).toBeGreaterThan(0);
  });

  it('always ends with a winner, and soon after the arena heats up', () => {
    for (const a of BALL_IDS)
      for (const b of BALL_IDS) {
        const bt = fight(a, b, 11);
        expect(bt.winner === 0 || bt.winner === 1).toBe(true);
        expect(bt.f[bt.winner!].hp).toBeGreaterThan(0);
        expect(bt.t).toBeLessThan(SUDDEN_S + 60);
      }
  });

  it('is reproducible from the seed', () => {
    const x = fight('math', 'gacha', 5);
    const y = fight('math', 'gacha', 5);
    expect([x.winner, x.t, x.f[0].hp]).toEqual([y.winner, y.t, y.f[0].hp]);
  });

  it('keeps balls inside the arena and the roster roughly balanced', { timeout: 60_000 }, () => {
    const wins = Object.fromEntries(BALL_IDS.map((id) => [id, 0]));
    let time = 0;
    const N = 3;
    for (const a of BALL_IDS)
      for (const b of BALL_IDS)
        for (let s = 1; s <= N; s++) {
          const bt = fight(a, b, s * 31 + 7);
          for (const f of bt.f) {
            expect(f.x).toBeGreaterThanOrEqual(f.r - 0.01);
            expect(f.y).toBeLessThanOrEqual(150 - f.r + 0.01);
          }
          wins[bt.winner === 0 ? a : b]!++;
          time += bt.t;
        }
    const n = BALL_IDS.length;
    // Each ball fights 2n × N times; nobody should win almost always or almost never.
    for (const id of BALL_IDS) {
      const rate = wins[id]! / (2 * n * N);
      expect(rate, id).toBeGreaterThan(0.3);
      expect(rate, id).toBeLessThan(0.7);
    }
    // Fights are unhurried: on average well over 20 seconds.
    expect(time / (n * n * N)).toBeGreaterThan(22);
  });

  it('reports every ability', () => {
    const kinds = new Set<string>();
    const pairs = [
      ['chili', 'turtle'],
      ['rocket', 'ice'],
      ['hook', 'coconut'],
      ['math', 'mosquito'],
      ['dagger', 'brick'],
      ['mirror', 'crossbow'],
      ['bubble', 'blackhole'],
      ['mushroom', 'gacha'],
      ['cat', 'egg'],
      ['magnet', 'lightning'],
      ['slime', 'bomb'],
      ['ghost', 'boomerang'],
      ['bee', 'durian'],
      ['laser', 'tornado'],
      ['bowling', 'yinyang'],
      ['clock', 'meteor'],
      ['basketball', 'puffer'],
    ] as const;
    const srcs = new Set<string>();
    for (let s = 1; s <= 8; s++)
      for (const [a, b] of pairs) {
        const bt = new Battle(a, b, createRng(s));
        bt.launch(bt.autoAim(0), bt.autoAim(1));
        while (!bt.over && bt.t < 300) {
          bt.update(16);
          for (const e of bt.drain()) {
            kinds.add(e.kind === 'cast' ? `cast-${e.what}` : e.kind);
            if (e.kind === 'hit') srcs.add(e.src);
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
      'cast-hook',
      'cast-bolt',
      'cast-bubble',
      'cast-clone',
      'yank',
      'trap',
      'blade',
      'gacha',
      'hatch',
      'revive',
      'math',
      'heal',
      'shell-break',
      'zap',
      'polarity',
      'phase',
      'poison',
      'cast-boomerang',
      'laser',
      'spin',
      'rewind',
      'meteor-call',
      'meteor',
      'puff',
      'swish',
      'ko',
    ])
      expect(kinds, k).toContain(k);
    for (const src of ['thorns', 'boomerang', 'zap', 'blast', 'blade', 'bolt', 'meteor'])
      expect(srcs, src).toContain(src);
  });

  it('lets a cheer push your ball, with a cooldown, only after launch', () => {
    const bt = new Battle('chili', 'coconut', createRng(1));
    expect(bt.cheer(0, 0, 0)).toBe(false);
    bt.launch(Math.PI / 2, -Math.PI / 2);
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
