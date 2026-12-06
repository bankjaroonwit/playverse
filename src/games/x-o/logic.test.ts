import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  allLines,
  botMove,
  legalMoves,
  makeSpec,
  newState,
  outcome,
  place,
  targetFor,
  type Cell,
  type Level,
  type Mark,
  type State,
} from './logic';

const play = (s: State, spec: ReturnType<typeof makeSpec>, ...cells: number[]) =>
  cells.reduce((acc, i) => place(acc, spec, i).state, s);

describe('board', () => {
  it('counts the lines', () => {
    expect(allLines(3, 3)).toHaveLength(8);
    // 6×6, four in a row: 3 per row ×6 ×2 (rows, columns) + 9 per diagonal direction ×2.
    expect(allLines(6, 4)).toHaveLength(54);
  });

  it('three in a row wins; a full board with no line is a draw', () => {
    const spec = makeSpec(3, false, false);
    const won = play(newState(spec, 0), spec, 0, 3, 1, 4, 2);
    expect(outcome(won, spec)).toMatchObject({ kind: 'win', mark: 0, line: [0, 1, 2] });
    // X O X / X O O / O X X
    const draw = play(newState(spec, 0), spec, 0, 1, 2, 4, 3, 5, 7, 6, 8);
    expect(outcome(draw, spec)).toEqual({ kind: 'draw' });
  });

  it('bigger boards need four or five in a row', () => {
    const spec = makeSpec(6, false, false);
    expect(spec.win).toBe(4);
    const s = play(newState(spec, 0), spec, 0, 30, 7, 31, 14, 32, 21);
    expect(outcome(s, spec)).toMatchObject({ kind: 'win', mark: 0 });
    expect(makeSpec(9, false, false).win).toBe(5);
  });
});

describe('gravity', () => {
  it('a tap anywhere in a column lands at the bottom', () => {
    const spec = makeSpec(6, true, false);
    let s = newState(spec, 0);
    expect(legalMoves(s, spec)).toHaveLength(6);
    expect(targetFor(s, spec, 2)).toBe(32); // column 2, bottom row
    s = place(s, spec, 32).state;
    expect(targetFor(s, spec, 8)).toBe(26); // stacks on top
  });
});

describe('vanish', () => {
  it('each player keeps only their newest three marks on 3×3', () => {
    const spec = makeSpec(3, false, true);
    let s = play(newState(spec, 0), spec, 0, 8, 1, 3, 5, 2);
    const r = place(s, spec, 4); // X's 4th mark: the first (cell 0) vanishes
    expect(r.vanished).toBe(0);
    s = r.state;
    expect(s.cells[0]).toBeNull();
    expect(s.cells.filter((c) => c === 0)).toHaveLength(3);
  });

  it('a winning move keeps its marks', () => {
    const spec = makeSpec(3, false, true);
    const s = play(newState(spec, 0), spec, 3, 8, 6, 7, 1, 2);
    // X holds 3, 6, 1; its 4th mark at 0 completes 0-3-6, so nothing vanishes.
    const r = place(s, spec, 0);
    expect(outcome(r.state, spec)).toMatchObject({ kind: 'win', mark: 0 });
    expect(r.vanished).toBeNull();
  });
});

describe('bot', () => {
  it('takes a win and blocks a loss', () => {
    const spec = makeSpec(3, false, false);
    const cells: Cell[] = [0, 0, null, 1, 1, null, null, null, null];
    const rng = createRng(1);
    expect(botMove({ cells, history: [[], []], turn: 1 }, spec, 'normal', rng)).toBe(5);
    expect(botMove({ cells, history: [[], []], turn: 0 }, spec, 'normal', rng)).toBe(2);
    const block: Cell[] = [0, 0, null, 1, null, null, null, null, null];
    expect(botMove({ cells: block, history: [[], []], turn: 1 }, spec, 'hard', rng)).toBe(2);
  });

  it('never loses on hard 3×3 against random play', () => {
    const spec = makeSpec(3, false, false);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createRng(seed);
      const bot: Mark = (seed % 2) as Mark;
      let s = newState(spec, 0);
      while (!outcome(s, spec)) {
        const i = s.turn === bot ? botMove(s, spec, 'hard', rng) : rng.pick(legalMoves(s, spec));
        s = place(s, spec, i).state;
      }
      const o = outcome(s, spec)!;
      if (o.kind === 'win') expect(o.mark, `seed ${seed}`).toBe(bot);
    }
  });

  it('always plays a legal move, on every board and twist, and games end', () => {
    for (const size of [3, 6, 9])
      for (const gravity of [false, true])
        for (const vanish of [false, true])
          for (const level of ['easy', 'normal', 'hard'] as Level[]) {
            const spec = makeSpec(size, gravity, vanish);
            const rng = createRng(size * 7 + (gravity ? 1 : 0));
            let s = newState(spec, 0);
            let moves = 0;
            while (!outcome(s, spec) && moves < 400) {
              const i = botMove(s, spec, level, rng);
              expect(legalMoves(s, spec)).toContain(i);
              s = place(s, spec, i).state;
              moves++;
            }
            if (!vanish) expect(outcome(s, spec)).not.toBeNull();
          }
  });
});
