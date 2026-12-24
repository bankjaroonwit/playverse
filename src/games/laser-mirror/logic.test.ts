import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  bounce,
  hintFor,
  litCount,
  makeLevel,
  makeTroubles,
  pointsFor,
  shine,
  solvableWith,
  specFor,
  type Difficulty,
  type Lean,
  type Level,
  type Piece,
} from './logic';

const BIG = { cols: 7, rows: 8 };
const SMALL = { cols: 6, rows: 5 };
const board = (cols: number, rows: number, pieces: Record<number, Piece>): Level => ({
  cols,
  rows,
  pieces,
  mirrors: 3,
  solution: {},
});

describe('laser mirror', () => {
  it('bounces light the way a real mirror would, and back again', () => {
    expect(bounce(1, 0)).toBe(0); // heading right into "/" goes up
    expect(bounce(1, 1)).toBe(2); // heading right into "\" goes down
    for (const lean of [0, 1] as const)
      for (const dir of [0, 1, 2, 3] as const) {
        const out = bounce(dir, lean);
        expect(out % 2).not.toBe(dir % 2);
        // Light sent back the way it left comes out where it came in.
        expect(bounce(((out + 2) % 4) as 0, lean)).toBe((dir + 2) % 4);
      }
  });

  it('runs straight, stops at walls, and lights a target only with exactly its colours', () => {
    const l = board(4, 2, { 0: { kind: 'emitter', dir: 1, color: 1 }, 3: { kind: 'target', need: 1 } });
    expect(shine(l, {}).solved).toBe(true);
    expect(shine(l, {}).rays).toEqual([{ color: 1, x1: 0, y1: 0, x2: 3, y2: 0 }]);
    expect(shine({ ...l, pieces: { ...l.pieces, 2: { kind: 'wall' } } }, {}).solved).toBe(false);
    expect(shine(l, {}, 1).solved).toBe(false); // a moth in the way
    expect(shine({ ...l, pieces: { ...l.pieces, 3: { kind: 'target', need: 3 } } }, {}).solved).toBe(false);
    expect(
      shine({ ...l, pieces: { ...l.pieces, 7: { kind: 'emitter', dir: 0, color: 2 } } }, {}).got[3],
    ).toBe(3);
    // Green arriving as well spoils a target that only wants red.
    expect(
      shine({ ...l, pieces: { ...l.pieces, 7: { kind: 'emitter', dir: 0, color: 2 } } }, {}).solved,
    ).toBe(false);
  });

  it('splits light in two', () => {
    const l = board(3, 3, {
      3: { kind: 'emitter', dir: 1, color: 4 },
      4: { kind: 'splitter', lean: 0 },
      5: { kind: 'target', need: 4 },
      1: { kind: 'target', need: 4 },
    });
    expect(shine(l, {}).solved).toBe(true);
  });

  it('never hangs on light going round in circles', () => {
    const l = board(4, 4, { 8: { kind: 'emitter', dir: 1, color: 1 }, 9: { kind: 'splitter', lean: 1 } });
    // A ring of four mirrors fed by the splitter
    const ring: Record<number, Lean> = { 5: 0, 6: 1, 10: 0 };
    expect(shine(l, ring).rays.length).toBeLessThan(20);
    const rng = createRng(3);
    for (let k = 0; k < 500; k++) {
      const all: Record<number, Lean> = {};
      for (let i = 0; i < 16; i++) if (i !== 8 && i !== 9 && rng.chance(0.6)) all[i] = rng.int(0, 1) as Lean;
      expect(shine(l, all).rays.length).toBeLessThanOrEqual(16 * 4 + 1);
    }
  });

  for (const d of ['easy', 'normal', 'hard'] as Difficulty[])
    it(
      `${d} levels can always be solved, use every mirror, and are not given away`,
      { timeout: 60_000 },
      () => {
        let slowest = 0;
        let reduced = 0;
        let made = 0;
        for (let seed = 1; seed <= 25; seed++)
          for (const size of [BIG, SMALL])
            for (let n = 0; n < 6; n++) {
              const spec = specFor(d, n, size === SMALL);
              const decoys = seed % 2 ? 0 : 3;
              const t0 = performance.now();
              const l = makeLevel(createRng(seed * 100 + n), size, spec, decoys);
              slowest = Math.max(slowest, performance.now() - t0);
              made++;
              if (l.mirrors < spec.mirrors) reduced++;
              const light = shine(l, l.solution);
              expect(light.solved).toBe(true);
              expect(Object.keys(l.solution)).toHaveLength(l.mirrors);
              for (const k in l.solution) {
                expect(l.pieces[k]).toBeUndefined();
                expect(light.hit.has(Number(k))).toBe(true);
                expect(Number(k)).toBeLessThan(size.cols * size.rows);
              }
              expect(litCount(l, light)).toBe(
                Object.values(l.pieces).filter((p) => p.kind === 'target').length,
              );
              expect(solvableWith(l, 1)).toBe(false);
              expect(makeLevel(createRng(seed * 100 + n), size, spec, decoys)).toEqual(l);
            }
        // The game makes these while the ready screen shows, so none may take long.
        expect(slowest).toBeLessThan(1500);
        expect(reduced / made).toBeLessThan(0.2);
      },
    );

  it('following the hints solves any level', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const l = makeLevel(createRng(seed), BIG, specFor('normal', seed % 6, false), 0);
      const placed: Record<number, Lean> = {};
      for (let k = 0; k < l.mirrors; k++) {
        const h = hintFor(l, placed)!;
        placed[h.at] = h.lean;
      }
      expect(hintFor(l, placed)).toBeNull();
      expect(shine(l, placed).solved).toBe(true);
    }
  });

  it('scores spare mirrors and speed, and a little for part of the way', () => {
    const base = { solved: true, lit: 2, spare: 0, bonus: 50, lost: 0 };
    expect(pointsFor(base)).toBe(250);
    expect(pointsFor({ ...base, spare: 2, lost: 50 })).toBe(260);
    expect(pointsFor({ ...base, lost: 999 })).toBe(10);
    expect(pointsFor({ ...base, solved: false })).toBe(50);
    expect(pointsFor({ ...base, solved: false, lost: 100 })).toBe(0);
  });

  it('spaces troubles out and stays quiet when they are off', () => {
    expect(makeTroubles(createRng(1), 200_000, false, false)).toEqual([]);
    const all = makeTroubles(createRng(1), 200_000, true, true);
    for (const kind of ['flip', 'moth']) {
      const at = all.filter((x) => x.kind === kind).map((x) => x.at);
      expect(at.length).toBeGreaterThan(5);
      at.slice(1).forEach((x, i) => expect(x - at[i]!).toBeGreaterThan(10_000));
    }
  });
});
