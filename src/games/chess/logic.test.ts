import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  applyMove,
  botMove,
  capturedBy,
  fromFen,
  inCheck,
  legalMoves,
  newGame,
  outcome,
  squareName,
  type Move,
  type State,
} from './logic';

function perft(s: State, depth: number): number {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of legalMoves(s)) n += perft(applyMove(s, m), depth - 1);
  return n;
}

const at = (name: string) => (8 - Number(name[1])) * 8 + (name.charCodeAt(0) - 97);
function play(s: State, ...moves: string[]): State {
  for (const mv of moves) {
    const from = at(mv.slice(0, 2));
    const to = at(mv.slice(2, 4));
    const promo = mv[4];
    const m = legalMoves(s).find((x) => x.from === from && x.to === to && (!promo || x.promo === promo));
    if (!m) throw new Error(`illegal ${mv}`);
    s = applyMove(s, m);
  }
  return s;
}

describe('move generation (perft)', () => {
  it('start position', () => {
    const s = newGame();
    expect(perft(s, 1)).toBe(20);
    expect(perft(s, 2)).toBe(400);
    expect(perft(s, 3)).toBe(8902);
  });

  it('"Kiwipete": castling, en passant, promotions, pins', () => {
    const s = fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    expect(perft(s, 1)).toBe(48);
    expect(perft(s, 2)).toBe(2039);
  });

  it('endgame position with en passant subtleties', () => {
    const s = fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
    expect(perft(s, 1)).toBe(14);
    expect(perft(s, 2)).toBe(191);
    expect(perft(s, 3)).toBe(2812);
  });

  it('promotion-heavy position', () => {
    const s = fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
    expect(perft(s, 1)).toBe(6);
    expect(perft(s, 2)).toBe(264);
  });
});

describe('rules', () => {
  it("fool's mate is checkmate", () => {
    const s = play(newGame(), 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(inCheck(s)).toBe(true);
    expect(outcome(s)).toEqual({ kind: 'win', side: 1, reason: 'mate' });
  });

  it('stalemate is a draw', () => {
    expect(outcome(fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ kind: 'draw', reason: 'stalemate' });
  });

  it('castling moves the rook and removes the rights', () => {
    const s = play(newGame(), 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1');
    expect(s.board[at('g1')]?.type).toBe('k');
    expect(s.board[at('f1')]?.type).toBe('r');
    expect(s.castling.wk || s.castling.wq).toBe(false);
  });

  it('cannot castle through check', () => {
    const s = fromFen('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1');
    const castles = legalMoves(s).filter((m: Move) => m.castle);
    expect(castles.map((m) => m.castle)).toEqual(['Q']);
  });

  it('en passant captures the pawn beside', () => {
    const s = play(newGame(), 'e2e4', 'a7a6', 'e4e5', 'd7d5');
    const ep = legalMoves(s).find((m) => m.ep);
    expect(ep && squareName(ep.to)).toBe('d6');
    const after = applyMove(s, ep!);
    expect(after.board[at('d5')]).toBeNull();
  });

  it('pawns promote to any piece', () => {
    const s = fromFen('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    const promos = legalMoves(s).filter((m) => m.promo);
    expect(promos.map((m) => m.promo).sort()).toEqual(['b', 'n', 'q', 'r']);
    expect(play(s, 'a7a8n').board[at('a8')]?.type).toBe('n');
  });

  it('threefold repetition and insufficient material are draws', () => {
    let s = newGame();
    for (let i = 0; i < 2; i++) s = play(s, 'g1f3', 'g8f6', 'f3g1', 'f6g8');
    expect(outcome(s)).toEqual({ kind: 'draw', reason: 'repeat' });
    expect(outcome(fromFen('8/8/4k3/8/8/2KB4/8/8 w - - 0 1'))).toEqual({ kind: 'draw', reason: 'material' });
  });

  it('King of the Hill and Three-check variants', () => {
    const hill = play(fromFen('8/8/8/8/8/4K3/7P/k7 w - - 0 1'), 'e3e4');
    expect(outcome(hill, { hill: true, threeCheck: false })).toMatchObject({
      kind: 'win',
      side: 0,
      reason: 'hill',
    });
    expect(outcome(hill)).toBeNull();
    const s = fromFen('4k3/8/8/8/8/8/8/3QK3 w - - 0 1');
    s.checks = [2, 0];
    const checked = play(s, 'd1d8');
    expect(outcome(checked, { hill: false, threeCheck: true })).toMatchObject({
      kind: 'win',
      reason: 'checks',
    });
  });

  it('counts captured material', () => {
    const s = play(newGame(), 'e2e4', 'd7d5', 'e4d5');
    expect(capturedBy(s, 0)).toEqual(['p']);
  });
});

describe('bot', () => {
  it('takes a free queen and finds mate in one', () => {
    const free = fromFen('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
    const m = botMove(free, 'normal', createRng(1));
    expect(squareName(m.to)).toBe('d5');
    const mate = fromFen('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
    const mm = botMove(mate, 'normal', createRng(1));
    expect(outcome(applyMove(mate, mm))).toMatchObject({ kind: 'win', side: 0 });
  });

  it('hard bot answers quickly from the opening', () => {
    const t0 = performance.now();
    const m = botMove(newGame(), 'hard', createRng(2));
    expect(legalMoves(newGame()).some((x) => x.from === m.from && x.to === m.to)).toBe(true);
    expect(performance.now() - t0).toBeLessThan(4000);
  });

  it('a whole bot-vs-bot game ends', () => {
    let s = newGame();
    const rng = createRng(5);
    for (let i = 0; i < 400 && !outcome(s); i++) s = applyMove(s, botMove(s, 'easy', rng));
    expect(s.history.length).toBeGreaterThan(4);
  });
});
