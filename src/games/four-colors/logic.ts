import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Four Colors rules (pure, unit-tested). See README.md.
 * A shedding card game: match the top card's colour, number or symbol; action cards skip,
 * reverse or make the next player draw; wild cards pick the colour. First to empty their
 * hand wins the round and scores the cards left in everyone else's hand.
 */
export const COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type Color = (typeof COLORS)[number];
export type Kind = 'num' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface Card {
  id: number;
  kind: Kind;
  /** null for wild cards. */
  color: Color | null;
  /** 0–9 for number cards. */
  value?: number;
}

export const HAND_SIZE = 7;
export const ONE_CARD_PENALTY = 2;

export interface Rules {
  /** +2 on +2, +4 on either: the draw passes on and grows. */
  stack: boolean;
  /** 7 swaps hands with a chosen player; 0 passes every hand along. */
  sevenZero: boolean;
  /** Keep drawing until a card can be played. */
  drawUntil: boolean;
}

export interface Round {
  hands: Card[][];
  draw: Card[];
  discard: Card[];
  /** Colour to match (a wild's chosen colour, otherwise the top card's). */
  color: Color;
  turn: number;
  dir: 1 | -1;
  /** Stacked draws waiting for the current player (stack rule only). */
  pending: number;
  winner: number | null;
}

/** What happened, for the screen to animate. */
export type Event =
  | { type: 'play'; seat: number; card: Card }
  | { type: 'draw'; seat: number; count: number }
  | { type: 'skip'; seat: number }
  | { type: 'reverse' }
  | { type: 'swap'; a: number; b: number }
  | { type: 'rotate' };

/** The 108-card deck: per colour one 0, two each of 1–9, skip, reverse, +2; four wilds, four wild +4s. */
export function buildDeck(): Card[] {
  const out: Card[] = [];
  let id = 0;
  for (const color of COLORS) {
    out.push({ id: id++, kind: 'num', color, value: 0 });
    for (let v = 1; v <= 9; v++)
      for (let k = 0; k < 2; k++) out.push({ id: id++, kind: 'num', color, value: v });
    for (const kind of ['skip', 'reverse', 'draw2'] as const)
      for (let k = 0; k < 2; k++) out.push({ id: id++, kind, color });
  }
  for (let k = 0; k < 4; k++) out.push({ id: id++, kind: 'wild', color: null });
  for (let k = 0; k < 4; k++) out.push({ id: id++, kind: 'wild4', color: null });
  return out;
}

export const top = (r: Round) => r.discard[r.discard.length - 1]!;

/** Seat `steps` places on from `from` in the current direction. */
export function seatAfter(r: Pick<Round, 'hands' | 'dir'>, from: number, steps = 1): number {
  const n = r.hands.length;
  return (((from + r.dir * steps) % n) + n) % n;
}

/** Deal a round: seven cards each, then flip until a number card starts the pile. */
export function newRound(rng: SeededRng, seats: number, starter: number): Round {
  const deck = rng.shuffle(buildDeck());
  const hands = Array.from({ length: seats }, () => deck.splice(0, HAND_SIZE));
  let i = deck.findIndex((c) => c.kind === 'num');
  if (i < 0) i = 0;
  const [first] = deck.splice(i, 1);
  return {
    hands,
    draw: deck,
    discard: [first!],
    color: first!.color ?? 'red',
    turn: ((starter % seats) + seats) % seats,
    dir: 1,
    pending: 0,
    winner: null,
  };
}

/** Can `card` go on the pile right now? */
export function canPlay(card: Card, r: Round): boolean {
  const t = top(r);
  if (r.pending > 0) return card.kind === 'wild4' || (card.kind === 'draw2' && t.kind === 'draw2');
  if (card.color === null) return true;
  if (card.color === r.color) return true;
  if (card.kind === 'num') return t.kind === 'num' && t.value === card.value;
  return card.kind === t.kind;
}

export function playable(r: Round, seat: number): Card[] {
  return r.hands[seat]!.filter((c) => canPlay(c, r));
}

/** Take n cards for `seat`, reshuffling the discard pile (all but the top) when the deck runs out. */
export function drawCards(
  r: Round,
  seat: number,
  n: number,
  rng: SeededRng,
): { round: Round; drawn: Card[] } {
  let draw = [...r.draw];
  let discard = [...r.discard];
  const drawn: Card[] = [];
  for (let k = 0; k < n; k++) {
    if (draw.length === 0) {
      const keep = discard.pop()!;
      draw = rng.shuffle(discard);
      discard = [keep];
    }
    const c = draw.shift();
    if (!c) break; // every card is in someone's hand
    drawn.push(c);
  }
  const hands = r.hands.map((h, i) => (i === seat ? [...h, ...drawn] : h));
  return { round: { ...r, hands, draw, discard }, drawn };
}

export interface PlayChoice {
  /** For wild cards. */
  color?: Color;
  /** For a 7 under the seven-zero rule. */
  swapWith?: number;
}

/**
 * Play a card from the current player's hand and apply its effect. Returns the new round
 * and what happened. The caller checks canPlay first.
 */
export function play(
  r: Round,
  cardId: number,
  choice: PlayChoice,
  rules: Rules,
  rng: SeededRng,
): { round: Round; events: Event[] } {
  const seat = r.turn;
  const card = r.hands[seat]!.find((c) => c.id === cardId);
  if (!card) return { round: r, events: [] };
  const events: Event[] = [{ type: 'play', seat, card }];
  let hands = r.hands.map((h, i) => (i === seat ? h.filter((c) => c.id !== cardId) : h));
  let round: Round = {
    ...r,
    hands,
    discard: [...r.discard, card],
    color: card.color ?? choice.color ?? 'red',
  };
  const n = hands.length;
  // Going out wins at once, before any hand swapping.
  const out = hands[seat]!.length === 0;
  if (out) round = { ...round, winner: seat };

  if (!out && rules.sevenZero && card.kind === 'num' && card.value === 7 && choice.swapWith !== undefined) {
    const other = choice.swapWith;
    if (other !== seat && other >= 0 && other < n) {
      hands = hands.map((h, i) => (i === seat ? hands[other]! : i === other ? hands[seat]! : h));
      round = { ...round, hands };
      events.push({ type: 'swap', a: seat, b: other });
    }
  }
  if (!out && rules.sevenZero && card.kind === 'num' && card.value === 0) {
    // Every hand moves one seat on in the direction of play.
    hands = hands.map((_, i) => hands[seatAfter({ hands, dir: -round.dir as 1 | -1 }, i)]!);
    round = { ...round, hands };
    events.push({ type: 'rotate' });
  }

  const next = (steps: number) => seatAfter(round, seat, steps);
  switch (card.kind) {
    case 'skip':
      events.push({ type: 'skip', seat: next(1) });
      round = { ...round, turn: next(2) };
      break;
    case 'reverse':
      round = { ...round, dir: -round.dir as 1 | -1 };
      events.push({ type: 'reverse' });
      // With two players a reverse works like a skip: the same player goes again.
      round = { ...round, turn: n === 2 ? seat : seatAfter(round, seat, 1) };
      break;
    case 'draw2':
    case 'wild4': {
      const amount = card.kind === 'draw2' ? 2 : 4;
      if (rules.stack && round.winner === null) {
        round = { ...round, pending: round.pending + amount, turn: next(1) };
      } else {
        const victim = next(1);
        const total = round.pending + amount;
        const d = drawCards({ ...round, pending: 0 }, victim, total, rng);
        round = { ...d.round, turn: next(2) };
        events.push({ type: 'draw', seat: victim, count: d.drawn.length }, { type: 'skip', seat: victim });
      }
      break;
    }
    default:
      round = { ...round, turn: next(1) };
  }
  return { round, events };
}

/** The current player takes the stacked draws and loses the turn (stack rule). */
export function takePending(r: Round, rng: SeededRng): { round: Round; events: Event[] } {
  const seat = r.turn;
  const d = drawCards(r, seat, r.pending, rng);
  return {
    round: { ...d.round, pending: 0, turn: seatAfter(r, seat, 1) },
    events: [{ type: 'draw', seat, count: d.drawn.length }],
  };
}

/**
 * The current player draws (one card, or until one can be played with drawUntil).
 * Returns the cards drawn; the last one is playable if `canPlayDrawn`.
 */
export function drawForTurn(
  r: Round,
  rules: Rules,
  rng: SeededRng,
): { round: Round; drawn: Card[]; canPlayDrawn: boolean } {
  const seat = r.turn;
  let round = r;
  const drawn: Card[] = [];
  for (let k = 0; k < (rules.drawUntil ? 40 : 1); k++) {
    const d = drawCards(round, seat, 1, rng);
    round = d.round;
    if (d.drawn.length === 0) break;
    drawn.push(d.drawn[0]!);
    if (canPlay(d.drawn[0]!, round)) break;
  }
  const last = drawn[drawn.length - 1];
  return { round, drawn, canPlayDrawn: !!last && canPlay(last, round) };
}

/** End the current player's turn without playing (after drawing). */
export function pass(r: Round): Round {
  return { ...r, turn: seatAfter(r, r.turn, 1) };
}

/** Points a card is worth to the round winner. */
export function cardPoints(c: Card): number {
  if (c.kind === 'num') return c.value ?? 0;
  if (c.kind === 'wild' || c.kind === 'wild4') return 50;
  return 20;
}

export function handPoints(hand: readonly Card[]): number {
  return hand.reduce((s, c) => s + cardPoints(c), 0);
}

/** Points the round winner takes: everything left in the other hands. */
export function roundScore(r: Round): number {
  return r.hands.reduce((s, h, i) => (i === r.winner ? s : s + handPoints(h)), 0);
}

// --- Bots -------------------------------------------------------------------------------

export type BotMove = { type: 'play'; cardId: number; choice: PlayChoice } | { type: 'draw' };

/** The colour a player holds most of (wilds don't count); ties and empty hands use the rng. */
export function favouriteColor(hand: readonly Card[], rng: SeededRng): Color {
  const count = new Map<Color, number>(COLORS.map((c) => [c, 0]));
  for (const c of hand) if (c.color) count.set(c.color, count.get(c.color)! + 1);
  const best = Math.max(...count.values());
  return rng.pick(COLORS.filter((c) => count.get(c) === best));
}

/**
 * A simple, fair bot (it only looks at its own hand and how many cards others hold):
 * attacks when the next player is close to winning, otherwise sheds its most valuable
 * matching card and keeps wilds for when it has nothing else.
 */
export function botMove(r: Round, rules: Rules, rng: SeededRng): BotMove {
  const seat = r.turn;
  const hand = r.hands[seat]!;
  const options = playable(r, seat);
  if (options.length === 0) return { type: 'draw' };
  const nextCount = r.hands[seatAfter(r, seat, 1)]!.length;
  const danger = nextCount <= 2;
  const rank = (c: Card) => {
    const attack = c.kind === 'draw2' || c.kind === 'wild4' || c.kind === 'skip' || c.kind === 'reverse';
    let s = cardPoints(c);
    if (c.color === null) s -= danger ? 0 : 200; // save wilds
    if (danger && attack) s += 300;
    if (c.color === r.color) s += 5;
    return s + rng.next();
  };
  const card = [...options].sort((a, b) => rank(b) - rank(a))[0]!;
  const rest = hand.filter((c) => c.id !== card.id);
  const choice: PlayChoice = {};
  if (card.color === null) choice.color = favouriteColor(rest, rng);
  if (rules.sevenZero && card.kind === 'num' && card.value === 7) {
    // Swap with whoever holds the fewest cards (if that helps).
    let best = -1;
    r.hands.forEach((h, i) => {
      if (i !== seat && h.length < rest.length && (best < 0 || h.length < r.hands[best]!.length)) best = i;
    });
    if (best >= 0) choice.swapWith = best;
  }
  return { type: 'play', cardId: card.id, choice };
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  roundsWon: Readonly<Record<string, number>>,
): GameResult {
  return {
    ...resultFromScores(totals, { scoreUnit: 'points' }),
    stats: { roundsWon: Math.max(0, ...Object.values(roundsWon)) },
  };
}
