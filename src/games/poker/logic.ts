import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';
import { buildDeck, type Card } from '../_shared/cards';

/**
 * Texas Hold'em with play chips: dealing, blinds, four betting rounds, side pots,
 * showdown with best-five-of-seven hand ranking, and a simple equity-based bot.
 * Pure functions over immutable-ish state; the UI drives it one action at a time.
 */

// ------------------------------------------------------------------ hand ranking

export const CATEGORY = [
  'high',
  'pair',
  'twoPair',
  'trips',
  'straight',
  'flush',
  'fullHouse',
  'quads',
  'straightFlush',
] as const;
export type Category = (typeof CATEGORY)[number];

const VAL: Record<string, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};
export const cardValue = (c: Card) => VAL[c.rank]!;

export interface HandRank {
  /** Higher is better; comparable across any two hands. */
  score: number;
  category: Category;
  /** The five cards that make the hand. */
  best: Card[];
}

/** Rank exactly five cards. */
export function rank5(cards: Card[]): HandRank {
  const vals = cards.map(cardValue).sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0]!.suit);
  const uniq = [...new Set(vals)];
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0]! - uniq[4]! === 4) straightHigh = uniq[0]!;
    else if (uniq.join() === '14,5,4,3,2') straightHigh = 5; // the wheel, A-2-3-4-5
  }
  const counts = new Map<number, number>();
  for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
  // Groups by size, then value: e.g. full house [[3, K], [2, 4]].
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const shape = groups.map((g) => g[1]).join('');
  let cat: number;
  let tiebreak: number[];
  if (straightHigh && flush) [cat, tiebreak] = [8, [straightHigh]];
  else if (shape === '41') [cat, tiebreak] = [7, groups.map((g) => g[0])];
  else if (shape === '32') [cat, tiebreak] = [6, groups.map((g) => g[0])];
  else if (flush) [cat, tiebreak] = [5, vals];
  else if (straightHigh) [cat, tiebreak] = [4, [straightHigh]];
  else if (shape === '311') [cat, tiebreak] = [3, groups.map((g) => g[0])];
  else if (shape === '221') [cat, tiebreak] = [2, groups.map((g) => g[0])];
  else if (shape === '2111') [cat, tiebreak] = [1, groups.map((g) => g[0])];
  else [cat, tiebreak] = [0, vals];
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 15 + (tiebreak[i] ?? 0);
  return { score, category: CATEGORY[cat]!, best: cards };
}

/** Best five of up to seven cards. */
/**
 * Fewer than five cards (e.g. the two hole cards before the flop): only pairs, two pair,
 * trips and quads can exist yet. A flush or straight always needs five cards.
 */
function rankPartial(cards: Card[]): HandRank {
  const vals = cards.map(cardValue).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const top = groups[0]?.[1] ?? 0;
  const second = groups[1]?.[1] ?? 0;
  const cat = top === 4 ? 7 : top === 3 ? 3 : top === 2 && second === 2 ? 2 : top === 2 ? 1 : 0;
  const tiebreak = groups.map((g) => g[0]);
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 15 + (tiebreak[i] ?? 0);
  return { score, category: CATEGORY[cat]!, best: cards };
}

export function bestHand(cards: Card[]): HandRank {
  if (cards.length < 5) return rankPartial(cards);
  if (cards.length === 5) return rank5(cards);
  let best: HandRank | null = null;
  const pick = (start: number, chosen: Card[]) => {
    if (chosen.length === 5) {
      const r = rank5(chosen);
      if (!best || r.score > best.score) best = r;
      return;
    }
    for (let i = start; i <= cards.length - (5 - chosen.length); i++) pick(i + 1, [...chosen, cards[i]!]);
  };
  pick(0, []);
  return best!;
}

// ------------------------------------------------------------------ table state

export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export interface Seat {
  id: string;
  name: string;
  bot: boolean;
  chips: number;
  cards: Card[];
  /** Chips put in on this street. */
  bet: number;
  /** Chips put in this hand. */
  total: number;
  folded: boolean;
  allIn: boolean;
  acted: boolean;
  /** Has chips and was dealt in this hand. */
  inHand: boolean;
}

export interface Table {
  seats: Seat[];
  deck: Card[];
  board: Card[];
  street: Street;
  dealer: number;
  sb: number;
  bb: number;
  /** Seat to act, or -1 when nobody can (hand over or running out the board). */
  toAct: number;
  currentBet: number;
  minRaise: number;
  /** Last action of each seat this street, for the UI. */
  last: Record<number, Action | undefined>;
}

export type Action =
  { type: 'fold' } | { type: 'check' } | { type: 'call' } | { type: 'raise'; to: number } | { type: 'allin' };

export interface Options {
  canCheck: boolean;
  toCall: number;
  minRaiseTo: number;
  maxRaiseTo: number;
  canRaise: boolean;
}

export const pot = (t: Table) => t.seats.reduce((s, x) => s + x.total, 0);
const live = (s: Seat) => s.inHand && !s.folded;
const canAct = (s: Seat) => live(s) && !s.allIn;

function nextIndex(t: Table, from: number, ok: (s: Seat) => boolean): number {
  const n = t.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (ok(t.seats[i]!)) return i;
  }
  return -1;
}

function put(seat: Seat, amount: number) {
  const a = Math.min(amount, seat.chips);
  seat.chips -= a;
  seat.bet += a;
  seat.total += a;
  if (seat.chips === 0) seat.allIn = true;
}

/** Deal a new hand. `dealer` must be a seat with chips. */
export function startHand(
  players: { id: string; name: string; bot: boolean; chips: number }[],
  dealer: number,
  sb: number,
  bb: number,
  rng: SeededRng,
): Table {
  const deck = buildDeck(rng);
  const seats: Seat[] = players.map((p) => ({
    ...p,
    cards: [],
    bet: 0,
    total: 0,
    folded: false,
    allIn: false,
    acted: false,
    inHand: p.chips > 0,
  }));
  const t: Table = {
    seats,
    deck,
    board: [],
    street: 'preflop',
    dealer,
    sb,
    bb,
    toAct: -1,
    currentBet: 0,
    minRaise: bb,
    last: {},
  };
  for (let r = 0; r < 2; r++) for (const s of seats) if (s.inHand) s.cards.push(t.deck.pop()!);
  const dealt = seats.filter((s) => s.inHand).length;
  // Heads-up: the dealer posts the small blind and acts first before the flop.
  const sbSeat = dealt === 2 ? dealer : nextIndex(t, dealer, (s) => s.inHand);
  const bbSeat = nextIndex(t, sbSeat, (s) => s.inHand);
  put(seats[sbSeat]!, sb);
  put(seats[bbSeat]!, bb);
  t.currentBet = Math.max(seats[sbSeat]!.bet, seats[bbSeat]!.bet);
  t.toAct = nextIndex(t, bbSeat, canAct);
  settle(t);
  return t;
}

export function options(t: Table): Options {
  const s = t.seats[t.toAct]!;
  const toCall = Math.min(s.chips, t.currentBet - s.bet);
  const maxRaiseTo = s.bet + s.chips;
  const minRaiseTo = Math.min(maxRaiseTo, t.currentBet + t.minRaise);
  return {
    canCheck: t.currentBet === s.bet,
    toCall,
    minRaiseTo,
    maxRaiseTo,
    canRaise: maxRaiseTo > t.currentBet && t.seats.some((o, i) => i !== t.toAct && canAct(o)),
  };
}

function cloneTable(t: Table): Table {
  return {
    ...t,
    seats: t.seats.map((s) => ({ ...s, cards: [...s.cards] })),
    deck: [...t.deck],
    board: [...t.board],
    last: { ...t.last },
  };
}

/** Apply the current seat's action, then move the hand on as far as it goes by itself. */
export function act(table: Table, action: Action): Table {
  const t = cloneTable(table);
  const i = t.toAct;
  const s = t.seats[i]!;
  const o = options(t);
  let a: Action = action;
  if (a.type === 'check' && !o.canCheck) a = { type: 'call' };
  if (a.type === 'allin') a = { type: 'raise', to: o.maxRaiseTo };
  if (a.type === 'raise' && (!o.canRaise || a.to <= t.currentBet))
    a = o.canCheck ? { type: 'check' } : { type: 'call' };
  switch (a.type) {
    case 'fold':
      s.folded = true;
      break;
    case 'check':
      break;
    case 'call':
      put(s, o.toCall);
      break;
    case 'raise': {
      const to = Math.max(o.minRaiseTo, Math.min(o.maxRaiseTo, Math.round(a.to)));
      const raiseBy = to - t.currentBet;
      put(s, to - s.bet);
      if (raiseBy >= t.minRaise) t.minRaise = raiseBy;
      t.currentBet = Math.max(t.currentBet, s.bet);
      // Everyone else gets to answer the raise.
      for (const [k, other] of t.seats.entries()) if (k !== i) other.acted = false;
      break;
    }
  }
  s.acted = true;
  t.last[i] = s.allIn && a.type !== 'fold' ? { type: 'allin' } : a;
  t.toAct = nextIndex(t, i, canAct);
  settle(t);
  return t;
}

function roundDone(t: Table): boolean {
  return t.seats.filter(canAct).every((s) => s.acted && s.bet === t.currentBet);
}

/** Advance streets while nobody needs to act; ends at a seat to act or at showdown. */
function settle(t: Table) {
  for (;;) {
    if (t.seats.filter(live).length <= 1) {
      t.street = 'showdown';
      t.toAct = -1;
      return;
    }
    const actors = t.seats.filter(canAct);
    const done =
      roundDone(t) || (actors.length === 1 && actors[0]!.bet >= t.currentBet) || actors.length === 0;
    if (!done) {
      if (t.toAct < 0 || !canAct(t.seats[t.toAct]!))
        t.toAct = nextIndex(t, t.toAct < 0 ? t.dealer : t.toAct, canAct);
      return;
    }
    // Next street.
    for (const s of t.seats) {
      s.bet = 0;
      s.acted = false;
    }
    t.currentBet = 0;
    t.minRaise = t.bb;
    t.last = {};
    if (t.street === 'preflop') {
      t.board.push(t.deck.pop()!, t.deck.pop()!, t.deck.pop()!);
      t.street = 'flop';
    } else if (t.street === 'flop') {
      t.board.push(t.deck.pop()!);
      t.street = 'turn';
    } else if (t.street === 'turn') {
      t.board.push(t.deck.pop()!);
      t.street = 'river';
    } else {
      t.street = 'showdown';
      t.toAct = -1;
      return;
    }
    // If at most one player can still bet, keep dealing to the river.
    if (t.seats.filter(canAct).length <= 1) {
      t.toAct = -1;
      continue;
    }
    t.toAct = nextIndex(t, t.dealer, canAct);
  }
}

// ------------------------------------------------------------------ showdown

export interface PotResult {
  amount: number;
  winners: number[];
}

export interface HandResult {
  pots: PotResult[];
  /** Chips won per seat (gross). */
  won: Record<number, number>;
  ranks: Record<number, HandRank>;
  /** True when everyone else folded (no cards shown). */
  uncontested: boolean;
}

/** Split the chips into main and side pots and pay the best hand in each. */
export function showdown(t: Table): HandResult {
  const contenders = t.seats.map((s, i) => ({ s, i })).filter((x) => live(x.s));
  const ranks: Record<number, HandRank> = {};
  const uncontested = contenders.length === 1;
  if (!uncontested) for (const { s, i } of contenders) ranks[i] = bestHand([...s.cards, ...t.board]);
  const levels = [...new Set(contenders.map((x) => x.s.total))].sort((a, b) => a - b);
  const pots: PotResult[] = [];
  let prev = 0;
  for (const [k, level] of levels.entries()) {
    let amount = 0;
    for (const s of t.seats) amount += Math.min(s.total, level) - Math.min(s.total, prev);
    // Anything folded players put in above the top live level joins the last pot.
    if (k === levels.length - 1) for (const s of t.seats) amount += Math.max(0, s.total - level);
    const eligible = contenders.filter((x) => x.s.total >= level).map((x) => x.i);
    let winners = eligible;
    if (!uncontested) {
      const top = Math.max(...eligible.map((i) => ranks[i]!.score));
      winners = eligible.filter((i) => ranks[i]!.score === top);
    }
    if (amount > 0) pots.push({ amount, winners });
    prev = level;
  }
  const won: Record<number, number> = {};
  const n = t.seats.length;
  for (const p of pots) {
    const share = Math.floor(p.amount / p.winners.length);
    let rest = p.amount - share * p.winners.length;
    // Odd chips go to the first winners left of the dealer.
    const order = [...p.winners].sort((a, b) => ((a - t.dealer - 1 + n) % n) - ((b - t.dealer - 1 + n) % n));
    for (const w of order) {
      won[w] = (won[w] ?? 0) + share + (rest > 0 ? 1 : 0);
      if (rest > 0) rest--;
    }
  }
  return { pots, won, ranks, uncontested };
}

/** Chips after paying out a finished hand. */
export function payout(t: Table, r: HandResult): number[] {
  return t.seats.map((s, i) => s.chips + (r.won[i] ?? 0));
}

export function nextDealer(chips: number[], dealer: number): number {
  const n = chips.length;
  for (let k = 1; k <= n; k++) if (chips[(dealer + k) % n]! > 0) return (dealer + k) % n;
  return dealer;
}

/** Blinds for hand `h` (0-based): they grow by half every `every` hands. */
export function blindsFor(h: number, base: number, every: number): [number, number] {
  const level = every > 0 ? Math.floor(h / every) : 0;
  const bb = Math.round((base * 1.5 ** level) / 10) * 10;
  return [Math.max(5, Math.round(bb / 2 / 5) * 5), bb];
}

// ------------------------------------------------------------------ bot

/** Rough pre-flop strength 0…1 (pairs, high cards, suited, connected). */
export function preflopStrength(cards: Card[]): number {
  const [a, b] = cards.map(cardValue).sort((x, y) => y - x) as [number, number];
  let s = (a + b) / 28;
  if (a === b) s = 0.55 + (a / 14) * 0.45;
  if (cards[0]!.suit === cards[1]!.suit) s += 0.06;
  if (a - b === 1) s += 0.04;
  if (a - b > 4 && a !== b) s -= 0.06;
  return Math.max(0, Math.min(1, s));
}

/** Chance of winning at showdown against `opponents` random hands (Monte Carlo). */
export function equity(hole: Card[], board: Card[], opponents: number, rng: SeededRng, trials = 220): number {
  const used = new Set([...hole, ...board].map((c) => c.rank + c.suit));
  const rest = buildDeck(rng).filter((c) => !used.has(c.rank + c.suit));
  let score = 0;
  for (let t = 0; t < trials; t++) {
    const deck = rng.shuffle(rest);
    let k = 0;
    const full = [...board];
    while (full.length < 5) full.push(deck[k++]!);
    const mine = bestHand([...hole, ...full]).score;
    let best = 0;
    let ties = 0;
    for (let o = 0; o < opponents; o++) {
      const theirs = bestHand([deck[k++]!, deck[k++]!, ...full]).score;
      if (theirs > best) best = theirs;
      if (theirs === mine) ties++;
    }
    if (mine > best) score += 1;
    else if (mine === best) score += 1 / (ties + 1);
  }
  return score / trials;
}

export function botAction(t: Table, rng: SeededRng): Action {
  const s = t.seats[t.toAct]!;
  const o = options(t);
  const opponents = Math.max(1, t.seats.filter((x, i) => i !== t.toAct && live(x)).length);
  const strength =
    t.street === 'preflop'
      ? preflopStrength(s.cards) ** (1 + 0.25 * (opponents - 1))
      : equity(s.cards, t.board, opponents, rng, Math.round(80 + 160 / opponents));
  const total = pot(t);
  const potOdds = o.toCall / Math.max(1, total + o.toCall);
  const mood = rng.range(-0.06, 0.06);
  const e = strength + mood;
  const raiseTo = (frac: number) => ({
    type: 'raise' as const,
    to: Math.min(o.maxRaiseTo, Math.max(o.minRaiseTo, t.currentBet + Math.round((total * frac) / 10) * 10)),
  });
  if (e > 0.82 && o.canRaise) return rng.chance(0.25) ? { type: 'allin' } : raiseTo(1);
  if (e > 0.62 && o.canRaise && t.currentBet <= t.bb * 4) return raiseTo(0.6);
  if (o.canCheck) return rng.chance(0.08) && o.canRaise ? raiseTo(0.5) : { type: 'check' };
  if (e > potOdds + 0.06 || (o.toCall <= t.bb && e > 0.3)) return { type: 'call' };
  return { type: 'fold' };
}

export function buildResult(chips: Readonly<Record<string, number>>, hands: number): GameResult {
  return { ...resultFromScores({ ...chips }, { scoreUnit: 'points' }), stats: { hands } };
}
