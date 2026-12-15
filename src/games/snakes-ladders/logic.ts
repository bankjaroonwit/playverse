import type { SeededRng } from '@/core/services';

/**
 * Snakes and ladders rules (pure, unit-tested). Cells are numbered 1..last from the
 * bottom-left, snaking left-right then right-left row by row. A move is worked out in
 * full up front as a list of steps the screen then plays back.
 */
export type Special = 'swap' | 'again' | 'trap' | 'rocket' | 'shield' | 'mystery';
export const SPECIALS: readonly Special[] = ['swap', 'again', 'trap', 'rocket', 'shield', 'mystery'];

export interface Link {
  from: number;
  to: number;
}

export interface Board {
  size: number;
  last: number;
  ladders: Link[];
  snakes: Link[];
  specials: Record<number, Special>;
}

/** Row (0 = bottom) and column (0 = left) of a cell. */
export function cellRC(size: number, n: number) {
  const i = n - 1;
  const row = Math.floor(i / size);
  const k = i % size;
  return { row, col: row % 2 === 0 ? k : size - 1 - k };
}

/** The board everyone knows: hand-placed, the same every game. */
const CLASSIC: Record<
  number,
  { ladders: [number, number][]; snakes: [number, number][]; specials: [number, Special][] }
> = {
  10: {
    ladders: [
      [4, 25],
      [13, 46],
      [27, 54],
      [33, 49],
      [42, 63],
      [50, 69],
      [62, 81],
      [74, 92],
    ],
    snakes: [
      [99, 41],
      [89, 53],
      [76, 58],
      [66, 45],
      [57, 18],
      [43, 22],
      [37, 3],
      [24, 6],
    ],
    specials: [
      [9, 'again'],
      [16, 'shield'],
      [30, 'rocket'],
      [39, 'trap'],
      [52, 'mystery'],
      [60, 'swap'],
      [71, 'rocket'],
      [85, 'trap'],
      [95, 'mystery'],
    ],
  },
  8: {
    ladders: [
      [3, 20],
      [11, 28],
      [22, 37],
      [30, 45],
      [41, 58],
      [47, 62],
    ],
    snakes: [
      [63, 42],
      [55, 34],
      [46, 25],
      [38, 17],
      [27, 8],
      [19, 4],
    ],
    specials: [
      [7, 'again'],
      [14, 'shield'],
      [24, 'rocket'],
      [33, 'trap'],
      [43, 'swap'],
      [52, 'mystery'],
    ],
  },
};

export function classicBoard(size: 8 | 10, specialsOn = true): Board {
  const c = CLASSIC[size]!;
  return {
    size,
    last: size * size,
    ladders: c.ladders.map(([from, to]) => ({ from, to })),
    snakes: c.snakes.map(([from, to]) => ({ from, to })),
    specials: specialsOn ? Object.fromEntries(c.specials) : {},
  };
}

/**
 * A fresh random board: ladders and snakes that each span at least one row, never
 * sharing a cell, none on the first or last cell, and the top cells kept fair (no snake
 * within the last two cells, so a win is never stolen at the line).
 */
export function randomBoard(rng: SeededRng, size: 8 | 10, specialsOn = true): Board {
  const last = size * size;
  const used = new Set<number>([1, last]);
  const count = size === 10 ? 7 : 5;
  const row = (n: number) => cellRC(size, n).row;
  const pick = (lo: number, hi: number) => {
    for (let k = 0; k < 200; k++) {
      const n = rng.int(lo, hi);
      if (!used.has(n)) return n;
    }
    return -1;
  };
  const make = (up: boolean): Link | null => {
    for (let tries = 0; tries < 200; tries++) {
      const a = pick(2, last - 3);
      if (a < 0) return null;
      const span = rng.int(size, Math.round(size * 2.4));
      const b = up ? a + span : a - span;
      if (b < 2 || b > last - (up ? 1 : 3) || used.has(b) || row(a) === row(b)) continue;
      used.add(a);
      used.add(b);
      return { from: a, to: b };
    }
    return null;
  };
  const ladders: Link[] = [];
  const snakes: Link[] = [];
  for (let i = 0; i < count; i++) {
    const l = make(true);
    if (l) ladders.push(l);
    const s = make(false);
    if (s) snakes.push(s);
  }
  const specials: Record<number, Special> = {};
  if (specialsOn) {
    const n = size === 10 ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const c = pick(5, last - 4);
      if (c < 0) break;
      used.add(c);
      specials[c] = SPECIALS[i % SPECIALS.length]!;
    }
  }
  return { size, last, ladders, snakes, specials };
}

export interface Rules {
  /** Three sixes in a row sends you back to the start. */
  threeSixes: boolean;
  /** Roll two dice. */
  doubleDice: boolean;
  /** Landing on someone knocks them back 3. */
  bump: boolean;
  /** Every few rounds a gust blows everyone back 2. */
  wind: boolean;
  /** Every few rounds a snake moves. */
  slither: boolean;
}

export interface Game {
  board: Board;
  rules: Rules;
  /** Positions (0 = not on the board yet). */
  pos: number[];
  shield: boolean[];
  skip: boolean[];
  sixes: number[];
  turn: number;
  /** Turns played so far (all players). */
  turns: number;
  winner: number | null;
}

export const newGame = (board: Board, players: number, rules: Rules): Game => ({
  board,
  rules,
  pos: Array(players).fill(0),
  shield: Array(players).fill(false),
  skip: Array(players).fill(false),
  sixes: Array(players).fill(0),
  turn: 0,
  turns: 0,
  winner: null,
});

/** One beat of a move, for the screen to play back. */
export type Step =
  | { kind: 'hop'; who: number; to: number }
  | { kind: 'bounce'; who: number }
  | { kind: 'ladder'; who: number; from: number; to: number }
  | { kind: 'snake'; who: number; from: number; to: number }
  | { kind: 'blocked'; who: number; at: number }
  | { kind: 'special'; who: number; at: number; what: Special; result?: Special | 'back' }
  | {
      kind: 'jump';
      who: number;
      from: number;
      to: number;
      why: 'rocket' | 'swap' | 'back' | 'bump' | 'wind' | 'sixes';
    }
  | { kind: 'trapped'; who: number }
  | { kind: 'skipped'; who: number }
  | { kind: 'again'; who: number }
  | { kind: 'sixes'; who: number }
  | { kind: 'slither'; from: Link; to: Link }
  | { kind: 'wind' }
  | { kind: 'win'; who: number };

export interface Turn {
  who: number;
  dice: number[];
  steps: Step[];
  /** Whose turn is next. */
  next: number;
}

/** Throw the dice for whoever's turn it is and work out everything that follows. */
export function play(g: Game, rng: SeededRng): Turn {
  const who = g.turn;
  const steps: Step[] = [];
  const dice = g.rules.doubleDice ? [rng.int(1, 6), rng.int(1, 6)] : [rng.int(1, 6)];
  g.turns++;
  let again = false;
  if (g.skip[who]) {
    g.skip[who] = false;
    steps.push({ kind: 'skipped', who });
    return finishTurn(g, who, [], steps, false, rng);
  }
  const roll = dice.reduce((a, b) => a + b, 0);
  const six = dice.length === 1 ? dice[0] === 6 : dice[0] === dice[1];
  if (six) g.sixes[who]!++;
  else g.sixes[who] = 0;
  if (six && g.rules.threeSixes && g.sixes[who]! >= 3) {
    g.sixes[who] = 0;
    steps.push({ kind: 'sixes', who });
    steps.push({ kind: 'jump', who, from: g.pos[who]!, to: 0, why: 'sixes' });
    g.pos[who] = 0;
    return finishTurn(g, who, dice, steps, false, rng);
  }
  if (six) again = true;
  walk(g, who, roll, steps);
  if (g.winner === null) {
    const extra = land(g, who, steps, rng, 0);
    again ||= extra;
  }
  return finishTurn(g, who, dice, steps, again, rng);
}

/** Hop cell by cell; past the last cell, bounce back. */
function walk(g: Game, who: number, roll: number, steps: Step[]) {
  const last = g.board.last;
  let p = g.pos[who]!;
  let dir = 1;
  for (let i = 0; i < roll; i++) {
    if (p === last) dir = -1;
    p += dir;
    steps.push({ kind: 'hop', who, to: p });
    if (p === last && i < roll - 1) steps.push({ kind: 'bounce', who });
  }
  g.pos[who] = p;
  if (p === last) {
    g.winner = who;
    steps.push({ kind: 'win', who });
  }
}

/** Whatever is on the landing cell: ladder, snake, special, other players. Returns whether to roll again. */
function land(g: Game, who: number, steps: Step[], rng: SeededRng, depth: number): boolean {
  if (depth > 4 || g.winner !== null) return false;
  const b = g.board;
  const p = g.pos[who]!;
  const ladder = b.ladders.find((l) => l.from === p);
  if (ladder) {
    steps.push({ kind: 'ladder', who, from: p, to: ladder.to });
    g.pos[who] = ladder.to;
    if (ladder.to === b.last) {
      g.winner = who;
      steps.push({ kind: 'win', who });
      return false;
    }
    return land(g, who, steps, rng, depth + 1);
  }
  const snake = b.snakes.find((s) => s.from === p);
  if (snake) {
    if (g.shield[who]) {
      g.shield[who] = false;
      steps.push({ kind: 'blocked', who, at: p });
      return false;
    }
    steps.push({ kind: 'snake', who, from: p, to: snake.to });
    g.pos[who] = snake.to;
    return land(g, who, steps, rng, depth + 1);
  }
  let again = false;
  const sp = b.specials[p];
  if (sp) again = special(g, who, sp, steps, rng, depth);
  bump(g, who, steps);
  return again;
}

function special(g: Game, who: number, what: Special, steps: Step[], rng: SeededRng, depth: number): boolean {
  const p = g.pos[who]!;
  switch (what) {
    case 'again':
      steps.push({ kind: 'special', who, at: p, what });
      return true;
    case 'trap':
      steps.push({ kind: 'special', who, at: p, what });
      g.skip[who] = true;
      return false;
    case 'shield':
      steps.push({ kind: 'special', who, at: p, what });
      g.shield[who] = true;
      return false;
    case 'rocket': {
      steps.push({ kind: 'special', who, at: p, what });
      const to = Math.min(g.board.last - 1, p + rng.int(3, 8));
      steps.push({ kind: 'jump', who, from: p, to, why: 'rocket' });
      g.pos[who] = to;
      return land(g, who, steps, rng, depth + 1);
    }
    case 'swap': {
      // Swap with the leader, or (if you lead) with whoever is last.
      const others = g.pos.map((q, i) => ({ q, i })).filter((o) => o.i !== who);
      if (!others.length) return false;
      const lead = others.reduce((a, o) => (o.q > a.q ? o : a));
      const tail = others.reduce((a, o) => (o.q < a.q ? o : a));
      const other = lead.q > p ? lead : tail;
      if (other.q === p) {
        steps.push({ kind: 'special', who, at: p, what });
        return false;
      }
      steps.push({ kind: 'special', who, at: p, what });
      steps.push({ kind: 'jump', who, from: p, to: other.q, why: 'swap' });
      steps.push({ kind: 'jump', who: other.i, from: other.q, to: p, why: 'swap' });
      g.pos[who] = other.q;
      g.pos[other.i] = p;
      return false;
    }
    case 'mystery': {
      const r = rng.pick(['rocket', 'again', 'trap', 'back', 'shield'] as const);
      steps.push({ kind: 'special', who, at: p, what, result: r });
      if (r === 'back') {
        const to = Math.max(1, p - rng.int(3, 6));
        steps.push({ kind: 'jump', who, from: p, to, why: 'back' });
        g.pos[who] = to;
        return land(g, who, steps, rng, depth + 1);
      }
      if (r === 'again') return true;
      if (r === 'trap') g.skip[who] = true;
      if (r === 'shield') g.shield[who] = true;
      if (r === 'rocket') {
        const to = Math.min(g.board.last - 1, p + rng.int(3, 8));
        steps.push({ kind: 'jump', who, from: p, to, why: 'rocket' });
        g.pos[who] = to;
        return land(g, who, steps, rng, depth + 1);
      }
      return false;
    }
  }
}

/** Bump troublemaker: whoever was already on the cell gets knocked back 3. */
function bump(g: Game, who: number, steps: Step[]) {
  if (!g.rules.bump) return;
  const p = g.pos[who]!;
  if (p <= 1) return;
  g.pos.forEach((q, i) => {
    if (i === who || q !== p) return;
    const to = Math.max(1, q - 3);
    steps.push({ kind: 'jump', who: i, from: q, to, why: 'bump' });
    g.pos[i] = to;
  });
}

function finishTurn(
  g: Game,
  who: number,
  dice: number[],
  steps: Step[],
  again: boolean,
  rng: SeededRng,
): Turn {
  const n = g.pos.length;
  let next = who;
  if (g.winner === null) {
    if (!again) next = (who + 1) % n;
    else steps.push({ kind: 'again', who });
    // Every three rounds: a gust of wind, or a snake on the move.
    const round = g.turns % (n * 3) === 0;
    if (round && g.rules.wind) {
      steps.push({ kind: 'wind' });
      g.pos.forEach((q, i) => {
        if (q <= 1) return;
        const to = Math.max(1, q - 2);
        steps.push({ kind: 'jump', who: i, from: q, to, why: 'wind' });
        g.pos[i] = to;
      });
    }
    if (round && g.rules.slither) slither(g, steps, rng);
    // A very long game ends with whoever is furthest along.
    if (g.turns >= 600) {
      const best = g.pos.reduce((a, q, i) => (q > g.pos[a]! ? i : a), 0);
      g.winner = best;
      steps.push({ kind: 'win', who: best });
    }
  }
  g.turn = next;
  return { who, dice, steps, next };
}

/** Slither troublemaker: one snake picks itself up and settles somewhere free. */
function slither(g: Game, steps: Step[], rng: SeededRng) {
  const b = g.board;
  if (!b.snakes.length) return;
  const i = rng.int(0, b.snakes.length - 1);
  const old = b.snakes[i]!;
  const used = new Set<number>([1, b.last]);
  for (const l of [...b.ladders, ...b.snakes]) if (l !== old) used.add(l.from).add(l.to);
  for (const k of Object.keys(b.specials)) used.add(Number(k));
  for (let tries = 0; tries < 100; tries++) {
    const from = rng.int(b.size + 1, b.last - 3);
    const to = from - rng.int(b.size, b.size * 3);
    if (to < 2 || used.has(from) || used.has(to)) continue;
    if (cellRC(b.size, from).row === cellRC(b.size, to).row) continue;
    const moved = { from, to };
    b.snakes[i] = moved;
    steps.push({ kind: 'slither', from: old, to: moved });
    return;
  }
}

/** Final order: the winner first, then by how far along everyone got. */
export function ranking(g: Game): number[] {
  return g.pos
    .map((q, i) => ({ q: i === g.winner ? Infinity : q, i }))
    .sort((a, b) => b.q - a.q)
    .map((o) => o.i);
}
