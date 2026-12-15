import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { cellRC, classicBoard, newGame, play, randomBoard, ranking, type Board, type Rules } from './logic';

const RULES: Rules = { threeSixes: true, doubleDice: false, bump: false, wind: false, slither: false };

/** A dice that rolls exactly these numbers (and then sixes), for scripted turns. */
function dice(...rolls: number[]) {
  const r = createRng(1);
  let i = 0;
  return {
    ...r,
    int: (lo: number, hi: number) => (lo === 1 && hi === 6 ? (rolls[i++] ?? 1) : r.int(lo, hi)),
  };
}

const empty = (size: 8 | 10): Board => ({ size, last: size * size, ladders: [], snakes: [], specials: {} });

describe('board', () => {
  it('numbers cells boustrophedon from the bottom left', () => {
    expect(cellRC(10, 1)).toEqual({ row: 0, col: 0 });
    expect(cellRC(10, 10)).toEqual({ row: 0, col: 9 });
    expect(cellRC(10, 11)).toEqual({ row: 1, col: 9 });
    expect(cellRC(10, 100)).toEqual({ row: 9, col: 0 });
  });

  it('random boards never share a cell, span rows, and keep the first and last cells clear', () => {
    for (const size of [8, 10] as const)
      for (let s = 1; s <= 40; s++) {
        const b = randomBoard(createRng(s), size);
        const cells = [
          ...b.ladders.flatMap((l) => [l.from, l.to]),
          ...b.snakes.flatMap((l) => [l.from, l.to]),
          ...Object.keys(b.specials).map(Number),
        ];
        expect(new Set(cells).size).toBe(cells.length);
        expect(cells).not.toContain(1);
        expect(cells).not.toContain(b.last);
        for (const l of b.ladders) {
          expect(l.to).toBeGreaterThan(l.from);
          expect(cellRC(size, l.to).row).not.toBe(cellRC(size, l.from).row);
        }
        for (const sn of b.snakes) {
          expect(sn.to).toBeLessThan(sn.from);
          expect(sn.from).toBeLessThanOrEqual(b.last - 3);
        }
        expect(b.ladders.length).toBeGreaterThanOrEqual(size === 10 ? 6 : 4);
        expect(b.snakes.length).toBeGreaterThanOrEqual(size === 10 ? 6 : 4);
      }
  });
});

describe('turns', () => {
  it('climbs ladders and slides down snakes', () => {
    const b = { ...empty(10), ladders: [{ from: 4, to: 25 }], snakes: [{ from: 30, to: 7 }] };
    const g = newGame(b, 2, RULES);
    const t = play(g, dice(4));
    expect(g.pos[0]).toBe(25);
    expect(t.steps.some((s) => s.kind === 'ladder')).toBe(true);
    play(g, dice(1));
    g.pos[1] = 26;
    g.turn = 1;
    play(g, dice(4));
    expect(g.pos[1]).toBe(7);
  });

  it('must land exactly on the last square: too far bounces back', () => {
    const g = newGame(empty(10), 1, RULES);
    g.pos[0] = 97;
    const t = play(g, dice(5));
    expect(g.pos[0]).toBe(98);
    expect(t.steps.some((s) => s.kind === 'bounce')).toBe(true);
    expect(g.winner).toBeNull();
    play(g, dice(2));
    expect(g.winner).toBe(0);
  });

  it('a six rolls again; three sixes in a row go back to the start', () => {
    const g = newGame(empty(10), 2, RULES);
    expect(play(g, dice(6)).next).toBe(0);
    play(g, dice(6));
    expect(g.pos[0]).toBe(12);
    const t = play(g, dice(6));
    expect(g.pos[0]).toBe(0);
    expect(t.steps.some((s) => s.kind === 'sixes')).toBe(true);
    expect(t.next).toBe(1);
  });

  it('special squares: shield blocks a snake, trap skips a turn, swap trades places with the leader', () => {
    const b: Board = {
      ...empty(10),
      snakes: [{ from: 10, to: 2 }],
      specials: { 3: 'shield', 5: 'trap', 8: 'swap' },
    };
    const g = newGame(b, 2, RULES);
    play(g, dice(3)); // p0 on 3: shield
    expect(g.shield[0]).toBe(true);
    g.pos[1] = 40;
    play(g, dice(1)); // p1 to 41
    play(g, dice(5)); // p0 3 → 8: swap with the leader
    expect(g.pos[0]).toBe(41);
    expect(g.pos[1]).toBe(8);
    g.pos[1] = 7;
    play(g, dice(3)); // p1 7 → 10, the snake: no shield, slides to 2
    expect(g.pos[1]).toBe(2);
    g.pos[0] = 1;
    g.turn = 0;
    play(g, dice(4)); // p0 1 → 5: trap
    expect(g.skip[0]).toBe(true);
    play(g, dice(1));
    const t = play(g, dice(4)); // p0 skips
    expect(t.steps[0]!.kind).toBe('skipped');
    expect(g.pos[0]).toBe(5);
  });

  it('bump knocks the player already there back 3', () => {
    const g = newGame(empty(10), 2, { ...RULES, bump: true });
    g.pos[1] = 20;
    g.pos[0] = 17;
    play(g, dice(3));
    expect(g.pos[1]).toBe(17);
    expect(g.pos[0]).toBe(20);
  });

  it('whole games always finish, with every troublemaker on', () => {
    for (let s = 1; s <= 60; s++) {
      const rng = createRng(s);
      const b = s % 2 ? randomBoard(rng, s % 3 ? 10 : 8) : classicBoard(10);
      const g = newGame(b, 2 + (s % 5), {
        threeSixes: true,
        doubleDice: s % 4 === 0,
        bump: true,
        wind: true,
        slither: true,
      });
      while (g.winner === null) play(g, rng);
      expect(g.winner).toBeGreaterThanOrEqual(0);
      expect(g.turns).toBeLessThanOrEqual(600);
      const order = ranking(g);
      expect(order[0]).toBe(g.winner);
      expect(new Set(order).size).toBe(g.pos.length);
    }
  });
});
