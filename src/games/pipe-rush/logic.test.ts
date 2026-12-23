import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CROSS_PTS,
  Flow,
  STARS,
  STAR_PTS,
  TILE_PTS,
  exitOf,
  firstToDrain,
  makeStage,
  trace,
  type Difficulty,
  type Ev,
  type Mods,
  type Stage,
  type Tile,
} from './logic';

const NONE: Mods = { rust: false, quake: false, dark: false, surge: false };
const ALL: Mods = { rust: true, quake: true, dark: true, surge: true };
const TALL = { cols: 6, rows: 8 };
const WIDE = { cols: 7, rows: 4 };

const run = (f: Flow, ms: number, dt = 16) => {
  const evs: Ev[] = [];
  for (let t = 0; t < ms && !f.view().end; t += dt) evs.push(...f.step(dt));
  return evs;
};
const solve = (f: Flow) => {
  for (const { i, rot } of f.stage.solution) {
    const kind = f.stage.tiles[i]!.kind;
    const mod = kind === 'straight' ? 2 : 4;
    for (let k = 0; k < 4 && kind !== 'cross' && (f.view().rots[i]! - rot) % mod !== 0; k++) f.turn(i);
  }
};
const tile = (kind: Tile['kind'], rot = 0, star = false): Tile => ({ kind, rot, star, stuck: false });
const tiny = (cols: number, tiles: Tile[], over: Partial<Stage> = {}): Stage => ({
  cols,
  rows: tiles.length / cols,
  tiles,
  source: 0,
  drain: 0,
  headMs: 1000,
  tileMs: 500,
  troubles: [],
  solution: [],
  ...over,
});

describe('pipe rush', () => {
  it('sends water through the right openings', () => {
    expect(exitOf('straight', 0, 0)).toBe(2);
    expect(exitOf('straight', 1, 0)).toBeNull();
    expect(exitOf('straight', 3, 1)).toBe(3);
    expect(exitOf('elbow', 0, 0)).toBe(1);
    expect(exitOf('elbow', 0, 1)).toBe(0);
    expect(exitOf('elbow', 3, 0)).toBe(3);
    expect(exitOf('elbow', 5, 2)).toBe(1);
    expect(exitOf('elbow', 0, 2)).toBeNull();
    expect(exitOf('cross', 0, 3)).toBe(1);
    expect(exitOf('rock', 0, 0)).toBeNull();
  });

  it('always makes stages that are unsolved but can be solved through every star', () => {
    for (let seed = 1; seed <= 150; seed++)
      for (const size of [TALL, WIDE])
        for (const mods of [NONE, { ...NONE, rust: true }]) {
          const s = makeStage(createRng(seed), seed % 7, size, 'normal', mods);
          const f = new Flow(s);
          expect(f.view().connected).toBe(false);
          expect(s.tiles.filter((t) => t.star)).toHaveLength(STARS);
          solve(f);
          expect(f.view().connected).toBe(true);
          expect(f.rush()).toBe(true);
          const evs = run(f, 20_000);
          expect(f.view().end).toBe('drain');
          expect(evs.filter((e) => e.type === 'star')).toHaveLength(STARS);
          expect(f.view().pts).toBe(2 * (s.solution.length * TILE_PTS + STARS * STAR_PTS));
        }
  });

  it('gives the same stage for the same seed, and faster water later and on hard', () => {
    const make = (n: number, d: Difficulty) => makeStage(createRng(5), n, TALL, d, ALL);
    expect(make(2, 'normal')).toEqual(make(2, 'normal'));
    expect(make(4, 'normal').tileMs).toBeLessThan(make(0, 'normal').tileMs);
    expect(make(0, 'hard').tileMs).toBeLessThan(make(0, 'easy').tileMs);
  });

  it('waits, fills tile by tile, and doubles the points at the tub', () => {
    const f = new Flow(tiny(1, [tile('straight'), tile('straight', 0, true)]));
    expect(run(f, 900)).toEqual([]);
    run(f, 200);
    expect(f.view().fills).toHaveLength(1);
    expect(f.view().pts).toBe(TILE_PTS);
    run(f, 3000);
    expect(f.view().end).toBe('drain');
    expect(f.view().pts).toBe(2 * (2 * TILE_PTS + STAR_PTS));
    expect(f.view().clock).toBeGreaterThan(1950);
    expect(f.view().clock).toBeLessThan(2050);
  });

  it('keeps single points on a leak, off the board or into a closed side', () => {
    const closed = new Flow(tiny(1, [tile('straight'), tile('straight', 1)]));
    run(closed, 5000);
    expect(closed.view()).toMatchObject({ end: 'leak', pts: TILE_PTS });
    const off = new Flow(tiny(1, [tile('elbow'), tile('straight')]));
    run(off, 5000);
    expect(off.view()).toMatchObject({ end: 'leak', pts: TILE_PTS });
    const first = new Flow(tiny(1, [tile('straight', 1)]));
    run(first, 5000);
    expect(first.view()).toMatchObject({ end: 'leak', pts: 0, fills: [] });
  });

  it('pays a bonus for running through a crossing twice', () => {
    // Down through the crossing, round the bottom right and back across it.
    const s = tiny(
      3,
      [
        tile('rock'),
        tile('straight'),
        tile('rock'),
        tile('elbow', 1),
        tile('cross'),
        tile('elbow', 2),
        tile('straight'),
        tile('elbow', 0),
        tile('elbow', 3),
      ],
      { source: 1, drain: 0 },
    );
    const f = new Flow(s);
    const evs = run(f, 10_000);
    expect(f.view().end).toBe('drain');
    expect(evs.filter((e) => e.type === 'cross')).toHaveLength(1);
    expect(f.view().pts).toBe(2 * (8 * TILE_PTS + CROSS_PTS));
  });

  it('locks wet, rusty, rock and crossing tiles, and everything once rushing', () => {
    const s = tiny(1, [
      tile('straight'),
      tile('straight'),
      { ...tile('elbow'), stuck: true },
      tile('rock'),
      tile('cross'),
    ]);
    const f = new Flow(s);
    expect(f.turn(0)).toBe(true);
    expect(f.turn(0)).toBe(true);
    run(f, 1100);
    expect(f.turn(0)).toBe(false);
    expect(f.turn(1)).toBe(true);
    expect([2, 3, 4, 99].map((i) => f.turn(i))).toEqual([false, false, false, false]);
    expect(f.rush()).toBe(false);
    const g = new Flow(tiny(1, [tile('straight'), tile('straight')]));
    expect(g.rush()).toBe(true);
    expect(g.turn(1)).toBe(false);
  });

  it('quakes never touch wet, rusty or next-in-line tiles', () => {
    let quakes = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = makeStage(createRng(seed), 0, TALL, 'easy', ALL);
      const f = new Flow(s);
      solve(f);
      for (let t = 0; t < 90_000 && !f.view().end; t += 16) {
        const before = f.view();
        const next = before.ahead[0];
        for (const e of f.step(16))
          if (e.type === 'trouble' && e.kind === 'quake') {
            quakes++;
            for (const i of e.cells) {
              expect(i).not.toBe(next);
              expect(s.tiles[i]!.stuck).toBe(false);
              expect(before.fills.some((x) => x.i === i)).toBe(false);
            }
          }
      }
      expect(f.view().end).not.toBeNull();
    }
    expect(quakes).toBeGreaterThan(20);
  });

  it('warns before each trouble; a surge speeds water up and the dark passes', () => {
    const line = Array.from({ length: 20 }, () => tile('straight'));
    const plain = new Flow(tiny(1, line));
    const surged = new Flow(tiny(1, line, { troubles: [{ at: 2000, kind: 'surge', order: [] }] }));
    run(plain, 4000);
    const evs = run(surged, 4000);
    expect(evs.filter((e) => e.type === 'warn' || e.type === 'trouble').map((e) => e.type)).toEqual([
      'warn',
      'trouble',
    ]);
    expect(surged.view().fills.length).toBeGreaterThan(plain.view().fills.length + 2);
    const dark = new Flow(tiny(1, line, { troubles: [{ at: 1000, kind: 'dark', order: [] }] }));
    run(dark, 1500);
    expect(dark.view().dark).toBe(true);
    run(dark, 4000);
    expect(dark.view().dark).toBe(false);
  });

  it('gives the first-to-the-tub bonus to the fastest, both on a tie, nobody on leaks', () => {
    const v = (end: 'drain' | 'leak', clock: number) => ({
      ...new Flow(tiny(1, [tile('straight')])).view(),
      end,
      clock,
    });
    expect(firstToDrain({ a: v('drain', 900), b: v('drain', 800) })).toEqual(['b']);
    expect(firstToDrain({ a: v('drain', 900), b: v('leak', 100) })).toEqual(['a']);
    expect(firstToDrain({ a: v('drain', 900), b: v('drain', 900) })).toEqual(['a', 'b']);
    expect(firstToDrain({ a: v('leak', 900), b: v('leak', 900) })).toEqual([]);
  });

  it('trace stops at the edge', () => {
    const s = tiny(1, [tile('elbow'), tile('straight')]);
    expect(trace(s, [0, 0], { i: 0, from: 0 })).toEqual({ cells: [0], drained: false });
  });
});
