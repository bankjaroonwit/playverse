import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  BOARDS,
  chord,
  emptyBoard,
  hiddenMine,
  MORE_MINES,
  neighbors,
  randomClosed,
  reveal,
  safeLeft,
  showMines,
  soloPoints,
  toggleFlag,
  type Board,
} from './logic';

const mineCount = (b: Board) => b.cells.filter((c) => c.mine).length;

describe('minesweeper board', () => {
  it('places every mine on the first reveal, never on or next to the tapped cell', () => {
    for (const size of ['small', 'medium', 'large'] as const)
      for (let s = 1; s <= 20; s++) {
        const b = emptyBoard(size);
        const tap = (s * 7) % b.cells.length;
        const { board, boom, opened } = reveal(createRng(s), b, tap);
        expect(mineCount(board)).toBe(BOARDS[size].mines);
        expect(boom).toBeNull();
        expect(opened).toBeGreaterThan(1);
        for (const j of [tap, ...neighbors(board, tap)]) expect(board.cells[j]!.mine).toBe(false);
      }
  });

  it('counts neighbouring mines correctly', () => {
    const { board } = reveal(createRng(3), emptyBoard('medium'), 0);
    board.cells.forEach((c, i) => {
      expect(c.n).toBe(neighbors(board, i).filter((j) => board.cells[j]!.mine).length);
    });
  });

  it('flood-fills zeros and stops at numbers', () => {
    const { board } = reveal(createRng(5), emptyBoard('small'), 40);
    board.cells.forEach((c, i) => {
      if (c.open && c.n === 0) for (const j of neighbors(board, i)) expect(board.cells[j]!.open).toBe(true);
    });
  });

  it('blows up on a mine, ignores flagged cells, and clears when every safe cell is open', () => {
    const rng = createRng(9);
    let b = reveal(rng, emptyBoard('small'), 0).board;
    const mine = b.cells.findIndex((c) => c.mine);
    const flagged = toggleFlag(b, mine);
    expect(reveal(rng, flagged, mine).opened).toBe(0);
    expect(reveal(rng, b, mine).boom).toBe(mine);
    // Open every safe cell one by one.
    b.cells.forEach((c, i) => {
      if (!c.mine) b = reveal(rng, b, i).board;
    });
    expect(safeLeft(b)).toBe(0);
    expect(showMines(b).cells.filter((c) => c.open).length).toBe(b.cells.length);
  });

  it('chords an open number once all its flags are placed', () => {
    const rng = createRng(4);
    let b = reveal(rng, emptyBoard('medium'), 70).board;
    const num = b.cells.findIndex(
      (c, i) => c.open && c.n > 0 && neighbors(b, i).some((j) => !b.cells[j]!.open && !b.cells[j]!.mine),
    );
    expect(num).toBeGreaterThanOrEqual(0);
    // Not enough flags yet: nothing happens.
    expect(chord(b, num).opened).toBe(0);
    for (const j of neighbors(b, num)) if (b.cells[j]!.mine) b = toggleFlag(b, j);
    const r = chord(b, num);
    expect(r.boom).toBeNull();
    expect(r.opened).toBeGreaterThan(0);
  });

  it('scores 10 a cell plus a speed bonus for a clear', () => {
    expect(soloPoints(10, false, 30)).toBe(100);
    expect(soloPoints(10, true, 30)).toBe(100 + 850);
    expect(soloPoints(10, true, 999)).toBe(100 + 200);
  });
});

describe('troublemakers', () => {
  it('"more mines" adds 40% more, and the first tap is still safe', () => {
    for (const size of ['small', 'medium', 'large'] as const) {
      const b = emptyBoard(size, true);
      expect(b.mines).toBe(Math.round(BOARDS[size].mines * MORE_MINES));
      const { board, boom } = reveal(createRng(9), b, 0);
      expect(boom).toBeNull();
      expect(mineCount(board)).toBe(b.mines);
    }
  });

  it('"itchy finger" only picks closed, unflagged cells; "lucky clover" only hidden mines', () => {
    let b = reveal(createRng(2), emptyBoard('small'), 30).board;
    const firstMine = b.cells.findIndex((c) => c.mine);
    b = toggleFlag(b, firstMine);
    for (let s = 1; s <= 40; s++) {
      const i = randomClosed(createRng(s), b)!;
      expect(b.cells[i]!.open || b.cells[i]!.flag).toBe(false);
      const m = hiddenMine(createRng(s), b)!;
      expect(b.cells[m]!.mine).toBe(true);
      expect(m).not.toBe(firstMine);
    }
    const allFlagged = b.cells.reduce((acc, c, i) => (c.mine && !c.flag ? toggleFlag(acc, i) : acc), b);
    expect(hiddenMine(createRng(1), allFlagged)).toBeNull();
  });
});
