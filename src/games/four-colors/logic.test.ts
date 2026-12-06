import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  HAND_SIZE,
  botMove,
  buildDeck,
  canPlay,
  cardPoints,
  drawCards,
  drawForTurn,
  newRound,
  play,
  roundScore,
  seatAfter,
  takePending,
  top,
  type Card,
  type Round,
  type Rules,
} from './logic';

const BASIC: Rules = { stack: false, sevenZero: false, drawUntil: false };
let nextId = 1000;
const num = (color: Card['color'], value: number): Card => ({ id: nextId++, kind: 'num', color, value });
const act = (kind: Card['kind'], color: Card['color'] = null): Card => ({ id: nextId++, kind, color });

function table(hands: Card[][], topCard: Card, extra: Partial<Round> = {}): Round {
  return {
    hands,
    draw: Array.from({ length: 30 }, (_, i) => num('red', i % 10)),
    discard: [topCard],
    color: topCard.color ?? 'red',
    turn: 0,
    dir: 1,
    pending: 0,
    winner: null,
    ...extra,
  };
}

describe('deck and deal', () => {
  it('has the 108 cards', () => {
    const d = buildDeck();
    expect(d).toHaveLength(108);
    expect(new Set(d.map((c) => c.id)).size).toBe(108);
    expect(d.filter((c) => c.kind === 'wild4')).toHaveLength(4);
    expect(d.filter((c) => c.color === 'blue' && c.kind === 'num' && c.value === 0)).toHaveLength(1);
    expect(d.filter((c) => c.color === 'blue' && c.kind === 'draw2')).toHaveLength(2);
  });

  it('deals seven each and starts on a number card', () => {
    for (let seed = 1; seed < 30; seed++) {
      const r = newRound(createRng(seed), 4, 2);
      expect(r.hands.every((h) => h.length === HAND_SIZE)).toBe(true);
      expect(top(r).kind).toBe('num');
      expect(r.turn).toBe(2);
      expect(r.draw.length + r.discard.length + 4 * HAND_SIZE).toBe(108);
    }
  });
});

describe('matching', () => {
  it('colour, number or symbol; wilds always', () => {
    const r = table([[]], num('blue', 7));
    expect(canPlay(num('blue', 2), r)).toBe(true);
    expect(canPlay(num('red', 7), r)).toBe(true);
    expect(canPlay(num('red', 3), r)).toBe(false);
    expect(canPlay(act('wild'), r)).toBe(true);
    expect(canPlay(act('skip', 'red'), r)).toBe(false);
    const s = table([[]], act('skip', 'green'));
    expect(canPlay(act('skip', 'red'), s)).toBe(true);
  });

  it('after a wild, the chosen colour counts', () => {
    const r = table([[]], act('wild'), { color: 'yellow' });
    expect(canPlay(num('yellow', 4), r)).toBe(true);
    expect(canPlay(num('red', 4), r)).toBe(false);
  });
});

describe('action cards', () => {
  const rng = createRng(1);
  it('skip jumps the next player', () => {
    const skip = act('skip', 'red');
    const r = table([[skip, num('red', 1)], [num('red', 2)], [num('red', 3)]], num('red', 5));
    expect(play(r, skip.id, {}, BASIC, rng).round.turn).toBe(2);
  });

  it('reverse turns the order; with two players it acts as a skip', () => {
    const rev = act('reverse', 'red');
    const three = table([[rev, num('red', 1)], [num('red', 2)], [num('red', 3)]], num('red', 5));
    const r3 = play(three, rev.id, {}, BASIC, rng).round;
    expect(r3.dir).toBe(-1);
    expect(r3.turn).toBe(2);
    const two = table([[rev, num('red', 1)], [num('red', 2)]], num('red', 5));
    expect(play(two, rev.id, {}, BASIC, rng).round.turn).toBe(0);
  });

  it('+2 makes the next player draw two and skips them', () => {
    const d2 = act('draw2', 'red');
    const r = table([[d2, num('red', 1)], [num('red', 2)], [num('red', 3)]], num('red', 5));
    const after = play(r, d2.id, {}, BASIC, rng).round;
    expect(after.hands[1]).toHaveLength(3);
    expect(after.turn).toBe(2);
  });

  it('wild +4 sets the colour and makes the next player draw four', () => {
    const w4 = act('wild4');
    const r = table([[w4, num('red', 1)], [num('red', 2)], [num('red', 3)]], num('red', 5));
    const after = play(r, w4.id, { color: 'green' }, BASIC, rng).round;
    expect(after.color).toBe('green');
    expect(after.hands[1]).toHaveLength(5);
    expect(after.turn).toBe(2);
  });

  it('stack rule: draws pile up until someone cannot stack', () => {
    const rules = { ...BASIC, stack: true };
    const a = act('draw2', 'red');
    const b = act('draw2', 'blue');
    let r = table([[a, num('red', 1)], [b, num('red', 2)], [num('green', 3)]], num('red', 5));
    r = play(r, a.id, {}, rules, rng).round;
    expect(r).toMatchObject({ pending: 2, turn: 1 });
    expect(canPlay(b, r)).toBe(true);
    expect(canPlay(num('red', 2), r)).toBe(false);
    r = play(r, b.id, {}, rules, rng).round;
    expect(r).toMatchObject({ pending: 4, turn: 2 });
    r = takePending(r, rng).round;
    expect(r.hands[2]).toHaveLength(5);
    expect(r).toMatchObject({ pending: 0, turn: 0 });
  });

  it('seven-zero: 7 swaps hands, 0 passes them along', () => {
    const rules = { ...BASIC, sevenZero: true };
    const seven = num('red', 7);
    const zero = num('red', 0);
    const r = table(
      [[seven, num('red', 1), num('red', 2)], [num('blue', 9)], [num('green', 3)]],
      num('red', 5),
    );
    const swapped = play(r, seven.id, { swapWith: 1 }, rules, rng).round;
    expect(swapped.hands[0]!.map((c) => c.color)).toEqual(['blue']);
    expect(swapped.hands[1]).toHaveLength(2);
    const z = table([[zero, num('red', 1)], [num('blue', 9)], [num('green', 3)]], num('red', 5));
    const rotated = play(z, zero.id, {}, rules, rng).round;
    expect(rotated.hands[1]![0]!.value).toBe(1); // seat 0's hand moved to seat 1
    expect(rotated.hands[0]![0]!.color).toBe('green');
  });

  it('playing your last card wins, even with a 7 under seven-zero', () => {
    const last = num('red', 7);
    const r = table([[last], [num('blue', 9), num('blue', 1)]], num('red', 5));
    const after = play(r, last.id, { swapWith: 1 }, { ...BASIC, sevenZero: true }, rng).round;
    expect(after.winner).toBe(0);
    expect(after.hands[0]).toHaveLength(0);
  });
});

describe('drawing', () => {
  it('reshuffles the discard pile when the deck runs out', () => {
    const r = table([[], []], num('red', 5), {
      draw: [],
      discard: [num('red', 1), num('red', 2), num('red', 3)],
    });
    const d = drawCards(r, 1, 2, createRng(2));
    expect(d.drawn).toHaveLength(2);
    expect(d.round.discard).toHaveLength(1);
    expect(top(d.round).value).toBe(3);
  });

  it('draw-until keeps going until a card fits', () => {
    const r = table([[num('blue', 1)], []], num('green', 5), {
      draw: [num('red', 1), num('red', 2), num('green', 8), num('red', 3)],
    });
    const once = drawForTurn(r, BASIC, createRng(1));
    expect(once.drawn).toHaveLength(1);
    expect(once.canPlayDrawn).toBe(false);
    const until = drawForTurn(r, { ...BASIC, drawUntil: true }, createRng(1));
    expect(until.drawn).toHaveLength(3);
    expect(until.canPlayDrawn).toBe(true);
  });
});

describe('scoring', () => {
  it('numbers by face, actions 20, wilds 50; the winner takes the rest', () => {
    expect(cardPoints(num('red', 8))).toBe(8);
    expect(cardPoints(act('reverse', 'red'))).toBe(20);
    expect(cardPoints(act('wild4'))).toBe(50);
    const r = table([[], [num('red', 3), act('wild')], [act('skip', 'blue')]], num('red', 1), { winner: 0 });
    expect(roundScore(r)).toBe(73);
  });
});

describe('bots', () => {
  it('play a legal card, or draw when they have none', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = newRound(createRng(seed), 3, 0);
      const m = botMove(r, BASIC, createRng(seed));
      if (m.type === 'play') {
        const card = r.hands[0]!.find((c) => c.id === m.cardId)!;
        expect(canPlay(card, r)).toBe(true);
        if (card.color === null) expect(m.choice.color).toBeDefined();
      } else expect(r.hands[0]!.some((c) => canPlay(c, r))).toBe(false);
    }
  });

  it('attack when the next player is about to win, and save wilds otherwise', () => {
    const d2 = act('draw2', 'red');
    const wild = act('wild');
    const n4 = num('red', 4);
    const calm = table(
      [
        [d2, n4, wild],
        [num('blue', 1), num('blue', 2), num('blue', 3)],
      ],
      num('red', 5),
    );
    expect(botMove(calm, BASIC, createRng(1))).toMatchObject({ type: 'play', cardId: d2.id });
    const w = table(
      [
        [wild, n4],
        [num('blue', 1), num('blue', 2), num('blue', 3)],
      ],
      num('red', 5),
    );
    expect(botMove(w, BASIC, createRng(1))).toMatchObject({ cardId: n4.id });
    const danger = table([[n4, act('skip', 'red')], [num('blue', 1)]], num('red', 5));
    expect(botMove(danger, BASIC, createRng(1))).toMatchObject({ type: 'play' });
    const m = botMove(danger, BASIC, createRng(1));
    expect(m.type === 'play' && m.cardId).not.toBe(n4.id);
  });

  it('a whole bots-only round always ends', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = createRng(seed);
      const rules = { stack: seed % 2 === 0, sevenZero: seed % 3 === 0, drawUntil: seed % 5 === 0 };
      let r = newRound(rng, 2 + (seed % 5), 0);
      let moves = 0;
      while (r.winner === null && moves < 3000) {
        moves++;
        if (r.pending > 0 && !r.hands[r.turn]!.some((c) => canPlay(c, r))) {
          r = takePending(r, rng).round;
          continue;
        }
        const m = botMove(r, rules, rng);
        if (m.type === 'play') r = play(r, m.cardId, m.choice, rules, rng).round;
        else {
          const d = drawForTurn(r, rules, rng);
          r = d.round;
          const last = d.drawn[d.drawn.length - 1];
          if (d.canPlayDrawn && last)
            r = play(r, last.id, { color: last.color ? undefined : 'red' }, rules, rng).round;
          else r = { ...r, turn: seatAfter(r, r.turn, 1) };
        }
      }
      expect(r.winner, `seed ${seed}`).not.toBeNull();
      const cards = r.hands.flat().length + r.draw.length + r.discard.length;
      expect(cards).toBe(108);
    }
  });
});
