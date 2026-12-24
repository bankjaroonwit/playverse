import { describe, expect, it } from 'vitest';
import { firstToSolve, localDelta, timeBonus } from './puzzleRounds';

describe('puzzle rounds', () => {
  const end = (solved: boolean, ms: number) => ({ solved, ms, pts: 0 });

  it('gives the first-to-solve bonus to the quickest solver, to both on a tie, to nobody if nobody solved it', () => {
    expect(firstToSolve({ a: end(true, 900), b: end(true, 800) })).toEqual(['b']);
    expect(firstToSolve({ a: end(true, 900), b: end(false, 100) })).toEqual(['a']);
    expect(firstToSolve({ a: end(true, 900), b: end(true, 900) })).toEqual(['a', 'b']);
    expect(firstToSolve({ a: end(false, 900), b: end(false, 900) })).toEqual([]);
  });

  it('pays 0–100 for the time left', () => {
    expect([0, 30_000, 60_000, 99_000].map((ms) => timeBonus(ms, 60_000))).toEqual([100, 50, 0, 0]);
  });

  it('turns a drag to match the seat the player is sitting in', () => {
    // The same screen movement, 3 right and 1 down, seen from each side of the table
    expect(localDelta(0, 3, 1)).toEqual([3, 1]);
    expect(localDelta(180, 3, 1)).toEqual([-3, -1]);
    expect(localDelta(90, 3, 1)).toEqual([1, -3]);
    expect(localDelta(270, 3, 1)).toEqual([-1, 3]);
  });
});
