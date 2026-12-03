import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  COLS,
  ROWS,
  adjacent,
  chainScore,
  chainSum,
  collapse,
  extendChain,
  hasSolution,
  makeGrid,
  makeTarget,
  solvableTarget,
  type Tile,
} from './logic';

const grid = (values: number[]): Tile[] => values.map((v, i) => ({ id: i + 1, v, x2: false }));

describe('number mayhem rules', () => {
  it('builds a full grid; negatives only with the modifier', () => {
    const rng = createRng(1);
    const g = makeGrid(rng, false);
    expect(g).toHaveLength(COLS * ROWS);
    expect(g.every((t) => t.v >= 1 && t.v <= 9)).toBe(true);
    const neg = Array.from({ length: 20 }, () => makeGrid(rng, true)).flat();
    expect(neg.some((t) => t.v < 0)).toBe(true);
  });

  it('knows which cells touch (diagonals too, no wrap-around)', () => {
    expect(adjacent(0, 1)).toBe(true);
    expect(adjacent(0, COLS + 1)).toBe(true);
    expect(adjacent(COLS - 1, COLS)).toBe(false);
    expect(adjacent(0, 2)).toBe(false);
  });

  it('extends, steps back and restarts chains', () => {
    expect(extendChain([], 7)).toEqual([7]);
    expect(extendChain([0], 1)).toEqual([0, 1]);
    expect(extendChain([0, 1], 1)).toEqual([0]);
    expect(extendChain([0, 1, 2], 1)).toEqual([0, 1]);
    expect(extendChain([0, 1], 0)).toEqual([0]); // dragging back onto the previous cell
    expect(extendChain([0, 1, 2], 0)).toEqual([0, 1, 2]);
    expect(extendChain([0], 20)).toEqual([20]);
  });

  it('sums and scores chains', () => {
    const g = grid(Array.from({ length: COLS * ROWS }, (_, i) => (i % 9) + 1));
    expect(chainSum(g, [0, 1, 2])).toBe(6);
    expect(chainScore(10, 3, false, 0)).toBe(30);
    expect(chainScore(10, 3, true, 2)).toBe(72);
  });

  it('drops tiles down and refills from the top', () => {
    const g = grid(Array.from({ length: COLS * ROWS }, (_, i) => i));
    const bottomLeft = (ROWS - 1) * COLS;
    const out = collapse(g, [bottomLeft], createRng(2), false);
    expect(out[bottomLeft]!.v).toBe((ROWS - 2) * COLS); // the tile above fell down
    expect(out[0]!.id).toBeGreaterThan(COLS * ROWS); // brand new tile at the top
    expect(out).toHaveLength(COLS * ROWS);
  });

  it('only offers targets the board can make', () => {
    const rng = createRng(3);
    for (let i = 0; i < 20; i++) {
      const g = makeGrid(rng, false);
      const t = solvableTarget(rng, g, i, false);
      expect(hasSolution(g, t)).toBe(true);
    }
    expect(hasSolution(grid(new Array(COLS * ROWS).fill(1)), 100)).toBe(false);
    expect(makeTarget(rng, 0, true)).toBeGreaterThanOrEqual(14);
  });
});
