import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { BALL_IDS } from './balls';
import {
  CPU,
  HEARTS,
  ROUNDS_PER_TURN,
  bracketResult,
  draftOptions,
  newBracket,
  nextMatch,
  recordWin,
} from './bracket';
import { ARENA, Battle, HAZARD_KINDS, SUDDEN_S, type BattleEvent } from './sim';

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

  it('always ends with a winner, and soon after the arena heats up', { timeout: 30_000 }, () => {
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

  it('keeps balls inside the arena and the roster roughly balanced', { timeout: 240_000 }, () => {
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
      ['mask', 'magician'],
      ['shark', 'raccoon'],
      ['bell', 'drum'],
      ['sprout', 'balloon'],
      ['seer', 'crossbow'],
      ['samurai', 'rubber'],
      ['wave', 'barrier'],
      ['barrier', 'crossbow'],
      ['spider', 'octopus'],
      ['kangaroo', 'slime'],
      ['dice', 'coin'],
      ['sniper', 'hedgehog'],
      ['snake', 'firecracker'],
      ['watermelon', 'snail'],
      ['voodoo', 'portal'],
      ['snail', 'portal'],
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
      'mask',
      'swap',
      'backstab',
      'steal',
      'echo',
      'beat',
      'grow',
      'tree-hit',
      'foresee',
      'dodge',
      'stance',
      'iai',
      'punch',
      'charge',
      'wave',
      'barrier',
      'reflect',
      'web',
      'web-snap',
      'ink',
      'jump',
      'stomp',
      'dice',
      'dice-hit',
      'flip',
      'aim',
      'snipe',
      'quills',
      'tail-bite',
      'cracker-drop',
      'cracker',
      'split',
      'shell-block',
      'curse',
      'portal',
      'ko',
    ])
      expect(kinds, k).toContain(k);
    for (const src of [
      'thorns',
      'boomerang',
      'zap',
      'blast',
      'blade',
      'bolt',
      'meteor',
      'echo',
      'tree',
      'magic',
      'counter',
      'iai',
      'punch',
      'wave',
      'web',
      'ink',
      'stomp',
      'snipe',
      'quill',
      'tail',
      'cracker',
      'seed',
    ])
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

describe('arena troublemakers', () => {
  it('take turns while picked, do their thing, keep balls inside and still let fights end', () => {
    const seen = new Set<string>();
    const did = { strike: 0, boon: 0 };
    let pulled = false;
    for (let seed = 1; seed <= 12; seed++) {
      const bt = new Battle(
        BALL_IDS[seed % BALL_IDS.length]!,
        BALL_IDS[(seed * 7) % BALL_IDS.length]!,
        createRng(seed),
        HAZARD_KINDS,
      );
      bt.launch(bt.autoAim(0), bt.autoAim(1));
      while (!bt.over && bt.t < 300) {
        const before = bt.f.map((f) => Math.hypot(f.x - (bt.hazard?.x ?? 0), f.y - (bt.hazard?.y ?? 0)));
        bt.update(16);
        const events: BattleEvent[] = bt.drain();
        for (const e of events) {
          if (e.kind === 'hazard') seen.add(e.hazard);
          if (e.kind === 'strike') did.strike++;
          if (e.kind === 'boon') did.boon++;
        }
        if (bt.hazard?.kind === 'vortex')
          pulled ||= bt.f.some(
            (f, i) => Math.hypot(f.x - bt.hazard!.x, f.y - bt.hazard!.y) < before[i]! - 0.3,
          );
        for (const f of bt.f) {
          expect(f.x).toBeGreaterThanOrEqual(f.r - 0.01);
          expect(f.x).toBeLessThanOrEqual(ARENA.W - f.r + 0.01);
          expect(f.y).toBeGreaterThanOrEqual(f.r - 0.01);
          expect(f.y).toBeLessThanOrEqual(ARENA.H - f.r + 0.01);
        }
        // None start once the arena heats up.
        if (bt.t > SUDDEN_S && bt.hazard) expect(bt.hazard.from).toBeLessThan(SUDDEN_S);
      }
      expect(bt.over).toBe(true);
    }
    expect([...seen].sort()).toEqual([...HAZARD_KINDS].sort());
    expect(did.strike).toBeGreaterThan(0);
    expect(did.boon).toBeGreaterThan(0);
    expect(pulled).toBe(true);
  });

  it('a single picked one keeps coming back, and none come when none are picked', () => {
    const one = new Battle('chili', 'brick', createRng(4), ['ice']);
    const none = new Battle('chili', 'brick', createRng(4));
    for (const bt of [one, none]) bt.launch(0.5, 2);
    let ices = 0;
    let any = 0;
    while (one.t < 36 && !one.over) {
      one.update(16);
      ices += one.drain().filter((e) => e.kind === 'hazard').length;
    }
    while (none.t < 36 && !none.over) {
      none.update(16);
      any += none.drain().filter((e) => e.kind === 'hazard').length;
    }
    expect(ices).toBeGreaterThanOrEqual(2);
    expect(any).toBe(0);
  });
});

describe('bracket', () => {
  it('plays turns of 3 rounds against the computer until someone runs out of hearts', () => {
    const rng = createRng(2);
    let b = newBracket(rng, ['me']);
    expect(b.kind).toBe('series');
    expect(b.hearts).toEqual({ me: HEARTS, [CPU]: HEARTS });
    const pair = nextMatch(b)!;
    expect(pair.slice().sort()).toEqual([CPU, 'me'].sort());
    // Turn 1: the computer takes one round, I take two. All three rounds are played.
    b = recordWin(rng, b, CPU, 'me');
    expect([b.turn, b.round]).toEqual([1, 2]);
    b = recordWin(rng, b, 'me', CPU);
    b = recordWin(rng, b, 'me', CPU);
    expect([b.turn, b.round]).toEqual([2, 1]);
    expect(b.hearts).toEqual({ me: 2, [CPU]: 1 });
    expect(nextMatch(b)).toEqual(pair);
    // Turn 2: the computer's last heart goes in the first round, which ends the game.
    b = recordWin(rng, b, 'me', CPU);
    expect(nextMatch(b)).toBeNull();
    expect(b.champion).toBe('me');
    const r = bracketResult(b, {});
    expect(r.rankings.map((x) => x.playerId)).toEqual(['me']);
  });

  it('pairs everyone with hearts each turn and ranks by who ran out last', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const rng = createRng(n);
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      let b = newBracket(rng, ids);
      let rounds = 0;
      const outOrder: string[] = [];
      for (let m = nextMatch(b); m; m = nextMatch(b)) {
        expect(m[0]).not.toBe(m[1]);
        expect(b.hearts[m[0]]).toBeGreaterThan(0);
        expect(b.hearts[m[1]]).toBeGreaterThan(0);
        expect(b.round).toBeLessThanOrEqual(ROUNDS_PER_TURN);
        const [w, l] = rng.chance(0.5) ? m : [m[1], m[0]];
        b = recordWin(rng, b, w, l);
        if (b.hearts[l] === 0) outOrder.push(l);
        rounds++;
      }
      // Every heart but the champion's remaining ones was lost, one per round.
      const left = b.hearts[b.champion!]!;
      expect(rounds).toBe(n * HEARTS - left);
      expect(outOrder).toHaveLength(n - 1);
      const r = bracketResult(b, {});
      expect(r.rankings).toHaveLength(n);
      expect(r.rankings[0]!.playerId).toBe(b.champion);
      // The first one out is last.
      expect(r.rankings.find((x) => x.playerId === outOrder[0])!.placement).toBe(n);
    }
  });

  it('gives an odd player out a bye, not the same one twice in a row', () => {
    const rng = createRng(9);
    let b = newBracket(rng, ['a', 'b', 'c']);
    const byes: string[] = [];
    while (b.champion === null && b.alive.length === 3) {
      if (b.round === 1 && byes.length < b.turn) byes.push(b.bye!);
      const m = nextMatch(b)!;
      b = recordWin(rng, b, m[0], m[1]);
    }
    for (let i = 1; i < byes.length; i++) expect(byes[i]).not.toBe(byes[i - 1]);
  });

  it('offers three different balls', () => {
    const o = draftOptions(createRng(4), ['chili']);
    expect(new Set(o).size).toBe(3);
    expect(o).not.toContain('chili');
  });
});
