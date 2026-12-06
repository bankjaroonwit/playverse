import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  DRAW_AFTER,
  N,
  applyMove,
  botMove,
  count,
  idx,
  legalMoves,
  newGame,
  outcome,
  type Level,
  type Piece,
  type Side,
  type State,
} from './logic';

const RULES = { backCapture: false };
let nid = 100;
const man = (side: Side): Piece => ({ id: nid++, side, king: false });
const king = (side: Side): Piece => ({ id: nid++, side, king: true });

function board(pieces: [number, number, Piece][], turn: Side = 0): State {
  const b: (Piece | null)[] = Array(N * N).fill(null);
  for (const [r, c, p] of pieces) b[idx(r, c)] = p;
  return { board: b, turn, chain: null, quiet: 0 };
}

describe('start', () => {
  it('eight men each on the two nearest rows, on dark squares', () => {
    const s = newGame();
    expect(count(s, 0)).toEqual({ men: 8, kings: 0 });
    expect(count(s, 1)).toEqual({ men: 8, kings: 0 });
    // Only the front row can move: 4 men × up to 2 squares, minus the edge = 7.
    expect(legalMoves(s, RULES)).toHaveLength(7);
  });
});

describe('men', () => {
  it('step forward only', () => {
    const s = board([[5, 2, man(0)]]);
    expect(
      legalMoves(s, RULES)
        .map((m) => m.to)
        .sort(),
    ).toEqual([idx(4, 1), idx(4, 3)].sort());
  });

  it('must capture, forward only by default', () => {
    const s = board([
      [5, 2, man(0)],
      [4, 3, man(1)],
      [6, 1, man(1)], // behind: can't be captured by a man
      [7, 6, man(0)],
    ]);
    const moves = legalMoves(s, RULES);
    expect(moves).toEqual([{ from: idx(5, 2), to: idx(3, 4), captured: idx(4, 3) }]);
    const back = legalMoves(s, { backCapture: true });
    expect(back).toHaveLength(2);
  });

  it('keep capturing with the same piece', () => {
    const s = board([
      [6, 1, man(0)],
      [5, 2, man(1)],
      [3, 4, man(1)],
      [0, 7, man(1)],
    ]);
    const first = applyMove(s, legalMoves(s, RULES)[0]!, RULES);
    expect(first.continues).toBe(true);
    expect(first.state.turn).toBe(0);
    expect(legalMoves(first.state, RULES)).toEqual([{ from: idx(4, 3), to: idx(2, 5), captured: idx(3, 4) }]);
    const second = applyMove(first.state, legalMoves(first.state, RULES)[0]!, RULES);
    expect(second.continues).toBe(false);
    expect(second.state.turn).toBe(1);
    expect(count(second.state, 1).men).toBe(1);
  });

  it('become a king on the far row', () => {
    const s = board([
      [1, 2, man(0)],
      [7, 0, man(1)],
    ]);
    const a = applyMove(s, { from: idx(1, 2), to: idx(0, 1) }, RULES);
    expect(a.promoted).toBe(true);
    expect(a.state.board[idx(0, 1)]!.king).toBe(true);
  });
});

describe('kings (ฮอส)', () => {
  it('fly any distance', () => {
    const s = board([
      [7, 0, king(0)],
      [0, 7, man(1)],
    ]);
    // The whole long diagonal up to the enemy man: 6 squares.
    expect(legalMoves(s, RULES)).toHaveLength(6);
  });

  it('capture from afar but must land right behind the captured piece', () => {
    const s = board([
      [7, 0, king(0)],
      [4, 3, man(1)],
      [0, 7, man(1)],
    ]);
    const moves = legalMoves(s, RULES);
    expect(moves).toEqual([{ from: idx(7, 0), to: idx(3, 4), captured: idx(4, 3) }]);
  });

  it('cannot jump two pieces in a row', () => {
    const s = board([
      [7, 0, king(0)],
      [5, 2, man(1)],
      [4, 3, man(1)],
    ]);
    expect(legalMoves(s, RULES).some((m) => m.captured !== undefined)).toBe(false);
  });

  it('may turn to capture again', () => {
    const s = board([
      [7, 0, king(0)],
      [5, 2, man(1)],
      [3, 2, man(1)],
      [0, 7, man(1)],
    ]);
    const a = applyMove(s, legalMoves(s, RULES)[0]!, RULES); // lands on (4,3)
    expect(a.continues).toBe(true);
    expect(legalMoves(a.state, RULES)).toEqual([{ from: idx(4, 3), to: idx(2, 1), captured: idx(3, 2) }]);
  });
});

describe('end of game', () => {
  it('no moves loses; long king shuffles are a draw', () => {
    const s = board([[0, 1, man(1)]], 1); // side 1 man stuck? it can move down: not stuck
    expect(outcome(s, RULES)).toBeNull();
    const stuck = board([[7, 0, man(1)]], 1); // on its last row, no forward squares
    expect(outcome(stuck, RULES)).toEqual({ kind: 'win', side: 0 });
    const shuffle = {
      ...board([
        [7, 0, king(0)],
        [0, 7, king(1)],
      ]),
      quiet: DRAW_AFTER,
    };
    expect(outcome(shuffle, RULES)).toEqual({ kind: 'draw' });
  });
});

describe('bot', () => {
  it('takes a free piece and plays only legal moves', () => {
    const s = board([
      [5, 2, man(0)],
      [4, 3, man(1)],
      [0, 7, man(1)],
    ]);
    expect(botMove(s, RULES, 'normal', createRng(1))).toMatchObject({ captured: idx(4, 3) });
  });

  it('bot vs bot games end (win or draw) at every level', () => {
    for (const level of ['easy', 'normal'] as Level[])
      for (let seed = 1; seed <= 4; seed++) {
        const rng = createRng(seed);
        let s = newGame();
        let plies = 0;
        while (!outcome(s, RULES) && plies < 600) {
          const m = botMove(s, RULES, level, rng);
          expect(legalMoves(s, RULES)).toContainEqual(m);
          s = applyMove(s, m, RULES).state;
          plies++;
        }
        expect(outcome(s, RULES), `${level} ${seed}`).not.toBeNull();
      }
  });
});
