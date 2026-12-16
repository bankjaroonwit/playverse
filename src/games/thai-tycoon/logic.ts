import type { SeededRng } from '@/core/services';

/**
 * Thai Tycoon rules (pure, unit-tested). A 28-square loop: provinces to buy, transport
 * links, fortune sticks, tax, and four corners. Every action returns a list of events the
 * screen plays back. Turns go: (maybe buy a lottery ticket) → roll → move → land →
 * (maybe a decision: buy / pay or haggle, then maybe take over / build) → end of turn.
 * The game ends at the round limit, on the first bankruptcy, or when someone holds three
 * whole regions or three landmarks.
 */

export type Region = 'isan' | 'upper' | 'north' | 'west' | 'central' | 'east' | 'south' | 'bkk';

export const REGIONS: Record<Region, { th: string; en: string; color: string }> = {
  isan: { th: 'อีสาน', en: 'Isan', color: '#a16207' },
  upper: { th: 'เหนือบน', en: 'Far North', color: '#be185d' },
  north: { th: 'ภาคเหนือ', en: 'North', color: '#16a34a' },
  west: { th: 'ตะวันตก', en: 'West', color: '#0ea5e9' },
  central: { th: 'ภาคกลาง', en: 'Central', color: '#ea580c' },
  east: { th: 'ตะวันออก', en: 'East', color: '#7c3aed' },
  south: { th: 'ภาคใต้', en: 'South', color: '#dc2626' },
  bkk: { th: 'กรุงเทพฯ', en: 'Bangkok', color: '#ca8a04' },
};

export type Tile =
  | { kind: 'prop'; th: string; en: string; icon: string; region: Region; price: number }
  | { kind: 'transport'; th: string; en: string; icon: string; price: number }
  | { kind: 'go' | 'jail' | 'temple' | 'cop' | 'chance' | 'tax'; icon: string };

const P = (th: string, en: string, icon: string, region: Region, price: number): Tile => ({
  kind: 'prop',
  th,
  en,
  icon,
  region,
  price,
});
const T = (th: string, en: string, icon: string): Tile => ({ kind: 'transport', th, en, icon, price: 1000 });

/** The board, square 0 (start) first, going round. */
export const TILES: readonly Tile[] = [
  { kind: 'go', icon: '🏁' },
  P('บุรีรัมย์', 'Buriram', '🏟️', 'isan', 600),
  P('อุบลฯ', 'Ubon', '🕯️', 'isan', 700),
  { kind: 'chance', icon: '🎋' },
  P('เชียงราย', 'Chiang Rai', '⛩️', 'upper', 900),
  P('น่าน', 'Nan', '🌾', 'upper', 1000),
  T('ตุ๊กตุ๊ก', 'Tuk-tuk', '🛺'),
  { kind: 'jail', icon: '🏛️' },
  P('เชียงใหม่', 'Chiang Mai', '🏔️', 'north', 1200),
  P('สุโขทัย', 'Sukhothai', '🛕', 'north', 1300),
  { kind: 'tax', icon: '📜' },
  P('กาญจน์', 'Kanchanaburi', '🌉', 'west', 1500),
  P('ประจวบ', 'Prachuap', '🏖️', 'west', 1600),
  T('เรือหางยาว', 'Longtail boat', '🛶'),
  { kind: 'temple', icon: '🛕' },
  P('อยุธยา', 'Ayutthaya', '🏯', 'central', 1800),
  P('ลพบุรี', 'Lopburi', '🐒', 'central', 1900),
  { kind: 'chance', icon: '🎋' },
  P('พัทยา', 'Pattaya', '🎡', 'east', 2100),
  P('ระยอง', 'Rayong', '🦐', 'east', 2200),
  T('รถไฟ', 'Train', '🚂'),
  { kind: 'cop', icon: '🚓' },
  P('ภูเก็ต', 'Phuket', '🏝️', 'south', 2500),
  P('กระบี่', 'Krabi', '🧗', 'south', 2600),
  { kind: 'chance', icon: '🎋' },
  P('เยาวราช', 'Yaowarat', '🏮', 'bkk', 3200),
  P('สยาม', 'Siam', '🛍️', 'bkk', 3500),
  T('สนามบิน', 'Airport', '✈️'),
];
export const JAIL = TILES.findIndex((t) => t.kind === 'jail');
export const N = TILES.length;
export const SALARY = 1500;
export const START_CASH = 10000;
/** Rent as a share of the land price: bare land, 1–3 Thai houses, landmark. */
export const RENT_MULT = [0.2, 0.6, 1.2, 1.8, 3] as const;
/** Level 4 is the landmark: it needs 3 houses first and can never be taken over. */
export const LANDMARK = 4;
/** Taking a square over costs this many times what it is worth (land + buildings). */
export const TAKEOVER = 1.5;
/** Whole regions, or landmarks, that win the game on the spot. */
export const WIN_REGIONS = 3;
export const WIN_LANDMARKS = 3;
export const FINE = 500;
export const TICKET = 100;
export const LOTTERY_SEED = 1000;
const STEP_ROUNDS = { season: 3, lottery: 4 } as const;

// ---------------------------------------------------------------- characters

export type Char = 'boss' | 'farmer' | 'tycoon' | 'seller' | 'seer' | 'rider';
export const CHARS: Record<Char, { icon: string; color: string }> = {
  boss: { icon: '🛺', color: '#f59e0b' },
  farmer: { icon: '🐘', color: '#94a3b8' },
  tycoon: { icon: '🐟', color: '#22d3ee' },
  seller: { icon: '🥭', color: '#f472b6' },
  seer: { icon: '🪁', color: '#a78bfa' },
  rider: { icon: '🛶', color: '#4ade80' },
};
export const CHAR_IDS = Object.keys(CHARS) as Char[];

// ---------------------------------------------------------------- seasons

export type Season = 'cool' | 'hot' | 'rainy';
export const SEASONS: Record<Season, { icon: string; boom: Region[] }> = {
  cool: { icon: '❄️', boom: ['north', 'upper'] },
  hot: { icon: '☀️', boom: ['south', 'east'] },
  rainy: { icon: '🌧️', boom: ['isan', 'central'] },
};
const SEASON_ORDER: Season[] = ['cool', 'hot', 'rainy'];

// ---------------------------------------------------------------- fortune sticks

export type Card =
  | { id: string; kind: 'gain'; amount: number }
  | { id: string; kind: 'lose'; amount: number }
  | { id: string; kind: 'goto'; to: number }
  | { id: string; kind: 'back'; steps: number }
  | { id: string; kind: 'jail' }
  | { id: string; kind: 'repairs'; perHouse: number }
  | { id: string; kind: 'birthday'; each: number };

export const CARDS: readonly Card[] = [
  { id: 'lotto2', kind: 'gain', amount: 1000 },
  { id: 'ordain', kind: 'gain', amount: 500 },
  { id: 'shop', kind: 'gain', amount: 1500 },
  { id: 'bonus', kind: 'gain', amount: 800 },
  { id: 'aircon', kind: 'lose', amount: 600 },
  { id: 'wedding', kind: 'lose', amount: 400 },
  { id: 'fine', kind: 'lose', amount: 300 },
  { id: 'beach', kind: 'goto', to: 22 },
  { id: 'home', kind: 'goto', to: 0 },
  { id: 'traffic', kind: 'back', steps: 3 },
  { id: 'police', kind: 'jail' },
  { id: 'flood', kind: 'repairs', perHouse: 250 },
  { id: 'party', kind: 'birthday', each: 200 },
];
/** How good a card is, for the seer who draws two and keeps one. */
function cardValue(c: Card): number {
  switch (c.kind) {
    case 'gain':
      return c.amount;
    case 'lose':
      return -c.amount;
    case 'goto':
      return c.to === 0 ? SALARY : 300;
    case 'back':
      return -200;
    case 'jail':
      return -1500;
    case 'repairs':
      return -c.perHouse * 2;
    case 'birthday':
      return c.each * 2;
  }
}

// ---------------------------------------------------------------- state

export interface Options {
  rounds: number;
  chars: boolean;
  seasons: boolean;
  lottery: boolean;
  haggle: boolean;
  /** Troublemakers. */
  songkran: boolean;
  angpao: boolean;
  loykratong: boolean;
  merit: boolean;
}

export interface Player {
  name: string;
  cpu: boolean;
  char: Char;
  cash: number;
  pos: number;
  /** Turns left in jail (0 = free). */
  jail: number;
  out: boolean;
  /** Lottery number held this draw, or null. */
  ticket: number | null;
}

export interface Game {
  opts: Options;
  players: Player[];
  /** Owner of each square (player index), or -1. */
  owner: number[];
  /** Buildings on each square: 0–3 Thai houses, 4 = landmark. */
  houses: number[];
  turn: number;
  round: number;
  season: Season;
  lotteryPot: number;
  templePot: number;
  winner: number | null;
  /** Why the game ended. */
  endReason: EndReason | null;
  doubles: number;
}

export type EndReason = 'rounds' | 'bankrupt' | 'regions' | 'landmarks';

export type Decision =
  | { kind: 'buy'; tile: number; price: number }
  | { kind: 'rent'; tile: number; amount: number; owner: number }
  /** Build on your own square: each option is a level you can reach now and what it costs. */
  | { kind: 'build'; tile: number; options: { level: number; cost: number }[] }
  /** Buy someone else's square off them (after paying the rent). */
  | { kind: 'takeover'; tile: number; price: number; owner: number };

export type Event =
  | { kind: 'dice'; who: number; dice: [number, number] }
  | { kind: 'move'; who: number; path: number[] }
  | { kind: 'salary'; who: number; amount: number }
  | { kind: 'gain'; who: number; amount: number; why: string }
  | { kind: 'pay'; who: number; to: number | null; amount: number; why: string }
  | { kind: 'buy'; who: number; tile: number; price: number }
  | { kind: 'build'; who: number; tile: number; level: number; cost: number }
  | { kind: 'takeover'; who: number; from: number; tile: number; price: number }
  | { kind: 'sell'; who: number; tile: number; amount: number }
  | { kind: 'card'; who: number; card: Card }
  | { kind: 'jail'; who: number }
  | { kind: 'free'; who: number; how: 'doubles' | 'fine' | 'served' }
  | { kind: 'stay'; who: number }
  | { kind: 'bankrupt'; who: number }
  | { kind: 'season'; season: Season }
  | { kind: 'lottery'; number: number; winners: number[]; amount: number }
  | { kind: 'ticket'; who: number; number: number }
  | { kind: 'festival'; name: 'songkran' | 'angpao' | 'loykratong' }
  | { kind: 'temple'; who: number; amount: number }
  | { kind: 'again'; who: number }
  | { kind: 'round'; round: number }
  | { kind: 'end'; winner: number; reason: EndReason };

export function newGame(seats: { name: string; cpu: boolean; char: Char }[], opts: Options): Game {
  return {
    opts,
    players: seats.map((s) => ({ ...s, cash: START_CASH, pos: 0, jail: 0, out: false, ticket: null })),
    owner: TILES.map(() => -1),
    houses: TILES.map(() => 0),
    turn: 0,
    round: 1,
    season: 'cool',
    lotteryPot: LOTTERY_SEED,
    templePot: 0,
    winner: null,
    endReason: null,
    doubles: 0,
  };
}

const charOf = (g: Game, i: number): Char | null => (g.opts.chars ? g.players[i]!.char : null);
const round50 = (n: number) => Math.round(n / 50) * 50;

/** Price to buy a square for this player (the boss gets 10% off). */
export function buyPrice(g: Game, who: number, tile: number) {
  const t = TILES[tile]!;
  if (t.kind !== 'prop' && t.kind !== 'transport') return 0;
  return charOf(g, who) === 'boss' ? round50(t.price * 0.9) : t.price;
}

/** What one level of building is worth: a house is half the land, the landmark the whole land. */
const levelValue = (price: number, level: number) => round50(price * (level === LANDMARK ? 1 : 0.5));

/** Cost of building level `level` on a square (the tycoon builds 30% cheaper). */
export function buildCost(g: Game, who: number, tile: number, level = g.houses[tile]! + 1) {
  const t = TILES[tile]!;
  if (t.kind !== 'prop' || level > LANDMARK) return 0;
  const base = levelValue(t.price, level);
  return charOf(g, who) === 'tycoon' ? round50(base * 0.7) : base;
}

/** Land plus buildings, at cost. */
function value(g: Game, tile: number) {
  const t = TILES[tile]!;
  if (t.kind !== 'prop' && t.kind !== 'transport') return 0;
  let v = t.price;
  if (t.kind === 'prop') for (let l = 1; l <= g.houses[tile]!; l++) v += levelValue(t.price, l);
  return v;
}

/** What taking over a square costs (landmarks can't be taken). */
export function takeoverPrice(g: Game, tile: number) {
  return g.houses[tile]! >= LANDMARK ? 0 : round50(value(g, tile) * TAKEOVER);
}

/** Levels you could build on your own square right now: up to 3 houses at once, then the landmark. */
export function buildOptions(g: Game, who: number, tile: number) {
  const t = TILES[tile]!;
  const h = g.houses[tile]!;
  if (t.kind !== 'prop' || g.owner[tile] !== who || h >= LANDMARK) return [];
  const cash = g.players[who]!.cash;
  const out: { level: number; cost: number }[] = [];
  const top = h === 3 ? LANDMARK : 3;
  let cost = 0;
  for (let l = h + 1; l <= top; l++) {
    cost += buildCost(g, who, tile, l);
    if (cost > cash) break;
    out.push({ level: l, cost });
  }
  return out;
}

/** Owns every square of the region. */
export function fullSet(g: Game, who: number, region: Region) {
  return TILES.every((t, i) => t.kind !== 'prop' || t.region !== region || g.owner[i] === who);
}

export function boom(g: Game, region: Region) {
  return g.opts.seasons && SEASONS[g.season].boom.includes(region);
}

/** What landing on an owned square costs. */
export function rent(g: Game, tile: number) {
  const t = TILES[tile]!;
  const o = g.owner[tile]!;
  if (o < 0) return 0;
  if (t.kind === 'transport') {
    const n = TILES.filter((x, i) => x.kind === 'transport' && g.owner[i] === o).length;
    return 250 * 2 ** (n - 1);
  }
  if (t.kind !== 'prop') return 0;
  const h = g.houses[tile]!;
  let r = round50(t.price * RENT_MULT[h]!);
  if (h === 0 && fullSet(g, o, t.region)) r *= 2;
  if (boom(g, t.region)) r *= 2;
  return r;
}

/** Cash plus what everything owned is worth (the score). */
export function worth(g: Game, who: number) {
  const p = g.players[who]!;
  if (p.out) return 0;
  let w = p.cash;
  TILES.forEach((_, i) => {
    if (g.owner[i] === who) w += value(g, i);
  });
  return w;
}

// ---------------------------------------------------------------- turn pieces

/** Buy a ticket for the next draw. */
export function buyTicket(g: Game, rng: SeededRng, ev: Event[]) {
  const p = g.players[g.turn]!;
  if (!g.opts.lottery || p.ticket !== null || p.cash < TICKET) return;
  p.cash -= TICKET;
  g.lotteryPot += TICKET;
  p.ticket = rng.int(0, 99);
  ev.push({ kind: 'ticket', who: g.turn, number: p.ticket });
}

/** Roll and move the player whose turn it is. Returns the decision they now face, if any. */
export function roll(g: Game, rng: SeededRng, ev: Event[]): Decision | null {
  const who = g.turn;
  const p = g.players[who]!;
  const dice: [number, number] = [rng.int(1, 6), rng.int(1, 6)];
  ev.push({ kind: 'dice', who, dice });
  const doubles = dice[0] === dice[1];
  if (p.jail > 0) {
    if (doubles) {
      p.jail = 0;
      ev.push({ kind: 'free', who, how: 'doubles' });
    } else if (p.jail === 1) {
      p.jail = 0;
      pay(g, who, null, FINE, 'fine', ev);
      ev.push({ kind: 'free', who, how: 'fine' });
      if (p.out) return null;
    } else {
      p.jail--;
      ev.push({ kind: 'stay', who });
      g.doubles = 0;
      return null;
    }
    g.doubles = 0;
  } else if (doubles) {
    g.doubles++;
    if (g.doubles >= 3) {
      g.doubles = 0;
      goJail(g, who, ev);
      return null;
    }
  } else g.doubles = 0;
  move(g, who, dice[0] + dice[1], ev);
  return land(g, rng, who, ev);
}

function move(g: Game, who: number, steps: number, ev: Event[]) {
  const p = g.players[who]!;
  const path: number[] = [];
  for (let i = 0; i < steps; i++) {
    p.pos = (p.pos + 1) % N;
    path.push(p.pos);
    if (p.pos === 0) salary(g, who, ev, path);
  }
  ev.push({ kind: 'move', who, path });
}

function salary(g: Game, who: number, ev: Event[], path?: number[]) {
  const amount = charOf(g, who) === 'rider' ? SALARY * 1.5 : SALARY;
  g.players[who]!.cash += amount;
  // Play the salary as the token passes the start: split the path there.
  if (path) {
    ev.push({ kind: 'move', who, path: path.splice(0) });
  }
  ev.push({ kind: 'salary', who, amount });
}

function goJail(g: Game, who: number, ev: Event[]) {
  const p = g.players[who]!;
  p.pos = JAIL;
  p.jail = 3;
  g.doubles = 0;
  ev.push({ kind: 'jail', who });
}

/** Whatever is on the square: returns a decision for the player, or handles it. */
function land(g: Game, rng: SeededRng, who: number, ev: Event[], depth = 0): Decision | null {
  const p = g.players[who]!;
  const tile = p.pos;
  const t = TILES[tile]!;
  if (t.kind === 'prop' && charOf(g, who) === 'farmer' && ['isan', 'upper', 'north'].includes(t.region)) {
    p.cash += 200;
    ev.push({ kind: 'gain', who, amount: 200, why: 'farm' });
  }
  switch (t.kind) {
    case 'prop':
    case 'transport': {
      const o = g.owner[tile]!;
      if (o < 0) {
        const price = buyPrice(g, who, tile);
        return p.cash >= price ? { kind: 'buy', tile, price } : null;
      }
      if (o === who) {
        const options = buildOptions(g, who, tile);
        return options.length ? { kind: 'build', tile, options } : null;
      }
      if (g.players[o]!.out || g.players[o]!.jail > 0) return null;
      return { kind: 'rent', tile, amount: rent(g, tile), owner: o };
    }
    case 'chance': {
      let card = rng.pick(CARDS);
      if (charOf(g, who) === 'seer') {
        const other = rng.pick(CARDS);
        if (cardValue(other) > cardValue(card)) card = other;
      }
      ev.push({ kind: 'card', who, card });
      return applyCard(g, rng, who, card, ev, depth);
    }
    case 'tax': {
      const amount = Math.min(1500, Math.max(200, round50(p.cash * 0.1)));
      pay(g, who, null, amount, 'tax', ev);
      if (g.opts.merit) g.templePot += amount;
      return null;
    }
    case 'cop':
      goJail(g, who, ev);
      return null;
    case 'temple':
      if (g.opts.merit && g.templePot > 0) {
        p.cash += g.templePot;
        ev.push({ kind: 'temple', who, amount: g.templePot });
        g.templePot = 0;
      }
      return null;
    default:
      return null;
  }
}

function applyCard(
  g: Game,
  rng: SeededRng,
  who: number,
  c: Card,
  ev: Event[],
  depth: number,
): Decision | null {
  const p = g.players[who]!;
  switch (c.kind) {
    case 'gain':
      p.cash += c.amount;
      ev.push({ kind: 'gain', who, amount: c.amount, why: 'card' });
      return null;
    case 'lose':
      pay(g, who, null, c.amount, 'card', ev);
      if (g.opts.merit) g.templePot += c.amount;
      return null;
    case 'jail':
      goJail(g, who, ev);
      return null;
    case 'goto': {
      const steps = (c.to - p.pos + N) % N || N;
      move(g, who, steps, ev);
      return depth < 2 ? land(g, rng, who, ev, depth + 1) : null;
    }
    case 'back': {
      const path: number[] = [];
      for (let i = 0; i < c.steps; i++) {
        p.pos = (p.pos - 1 + N) % N;
        path.push(p.pos);
      }
      ev.push({ kind: 'move', who, path });
      return depth < 2 ? land(g, rng, who, ev, depth + 1) : null;
    }
    case 'repairs': {
      const n = g.houses.reduce((s, h, i) => s + (g.owner[i] === who ? h : 0), 0);
      if (n) pay(g, who, null, n * c.perHouse, 'repairs', ev);
      return null;
    }
    case 'birthday':
      g.players.forEach((o, i) => {
        if (i === who || o.out) return;
        pay(g, i, who, c.each, 'birthday', ev);
      });
      return null;
  }
}

/**
 * Pay up. Short of cash, sell buildings then land back to the bank (half price) until
 * the bill is covered; still short, you're out and the creditor takes what is left.
 */
export function pay(g: Game, who: number, to: number | null, amount: number, why: string, ev: Event[]) {
  const p = g.players[who]!;
  if (p.cash < amount) raise(g, who, amount, ev);
  const paid = Math.min(amount, p.cash);
  p.cash -= paid;
  if (to !== null) g.players[to]!.cash += paid;
  ev.push({ kind: 'pay', who, to, amount: paid, why });
  // The online seller earns a cut whenever rent changes hands (not her own).
  if (why === 'rent' && g.opts.chars) {
    g.players.forEach((s, i) => {
      if (i === who || i === to || s.out || s.char !== 'seller') return;
      s.cash += 50;
      ev.push({ kind: 'gain', who: i, amount: 50, why: 'seller' });
    });
  }
  if (paid < amount) bankrupt(g, who, ev);
}

function raise(g: Game, who: number, need: number, ev: Event[]) {
  const p = g.players[who]!;
  // Buildings first, most expensive square first, then the land itself.
  const mine = TILES.map((t, i) => ({ t, i })).filter((x) => g.owner[x.i] === who);
  mine.sort((a, b) => ('price' in b.t ? b.t.price : 0) - ('price' in a.t ? a.t.price : 0));
  for (const { t, i } of mine) {
    while (p.cash < need && g.houses[i]! > 0 && t.kind === 'prop') {
      g.houses[i]!--;
      const amount = round50(t.price * 0.25);
      p.cash += amount;
      ev.push({ kind: 'sell', who, tile: i, amount });
    }
  }
  for (const { t, i } of mine) {
    if (p.cash >= need) break;
    if (g.houses[i]! > 0 || !('price' in t)) continue;
    const amount = round50(t.price * 0.5);
    g.owner[i] = -1;
    p.cash += amount;
    ev.push({ kind: 'sell', who, tile: i, amount });
  }
}

function bankrupt(g: Game, who: number, ev: Event[]) {
  if (g.winner !== null) return;
  const p = g.players[who]!;
  p.out = true;
  p.cash = 0;
  p.jail = 0;
  g.owner.forEach((o, i) => {
    if (o !== who) return;
    g.owner[i] = -1;
    g.houses[i] = 0;
  });
  ev.push({ kind: 'bankrupt', who });
  // The first bankruptcy ends the game: the richest still standing wins.
  finish(g, ev, 'bankrupt');
}

/** Three whole regions or three landmarks win on the spot. */
function checkWin(g: Game, who: number, ev: Event[]) {
  if (g.winner !== null) return;
  const regions = (Object.keys(REGIONS) as Region[]).filter((r) => fullSet(g, who, r)).length;
  const landmarks = g.houses.filter((h, i) => h >= LANDMARK && g.owner[i] === who).length;
  if (regions >= WIN_REGIONS) finish(g, ev, 'regions', who);
  else if (landmarks >= WIN_LANDMARKS) finish(g, ev, 'landmarks', who);
}

/** Progress towards the instant wins, for the screen and the computer. */
export function winProgress(g: Game, who: number) {
  return {
    regions: (Object.keys(REGIONS) as Region[]).filter((r) => fullSet(g, who, r)).length,
    landmarks: g.houses.filter((h, i) => h >= LANDMARK && g.owner[i] === who).length,
  };
}

/**
 * Settle a decision. `choice` true = buy / build / pay / take over; `factor` is the haggle
 * result on rent, `level` the level picked when building. Returns the next decision, if any
 * (after paying rent you may take the square over).
 */
export function decide(
  g: Game,
  d: Decision,
  choice: boolean,
  ev: Event[],
  factor = 1,
  level?: number,
): Decision | null {
  const who = g.turn;
  const p = g.players[who]!;
  if (d.kind === 'buy' && choice && p.cash >= d.price) {
    p.cash -= d.price;
    g.owner[d.tile] = who;
    ev.push({ kind: 'buy', who, tile: d.tile, price: d.price });
    checkWin(g, who, ev);
    // A fresh plot can be built on straight away.
    if (g.winner === null) {
      const options = buildOptions(g, who, d.tile);
      if (options.length) return { kind: 'build', tile: d.tile, options };
    }
  } else if (d.kind === 'build' && choice) {
    const opt = d.options.find((o) => o.level === level) ?? d.options[d.options.length - 1];
    if (opt && p.cash >= opt.cost) {
      p.cash -= opt.cost;
      g.houses[d.tile] = opt.level;
      ev.push({ kind: 'build', who, tile: d.tile, level: opt.level, cost: opt.cost });
      checkWin(g, who, ev);
    }
  } else if (d.kind === 'rent') {
    pay(g, who, d.owner, round50(d.amount * factor), 'rent', ev);
    if (p.out || g.winner !== null || g.owner[d.tile] !== d.owner) return null;
    const price = takeoverPrice(g, d.tile);
    if (price > 0 && p.cash >= price) return { kind: 'takeover', tile: d.tile, price, owner: d.owner };
  } else if (d.kind === 'takeover' && choice && p.cash >= d.price && g.owner[d.tile] === d.owner) {
    p.cash -= d.price;
    g.players[d.owner]!.cash += d.price;
    g.owner[d.tile] = who;
    ev.push({ kind: 'takeover', who, from: d.owner, tile: d.tile, price: d.price });
    checkWin(g, who, ev);
  }
  return null;
}

/** The computer's choice on a decision (by its character's habits). */
export function cpuChoice(
  g: Game,
  d: Decision,
  rng: SeededRng,
): { choice: boolean; haggle: boolean; level?: number } {
  const p = g.players[g.turn]!;
  const style = p.char;
  const keep = style === 'boss' ? 400 : style === 'farmer' ? 3000 : style === 'tycoon' ? 1000 : 1500;
  const completes = (tile: number) => {
    const t = TILES[tile]!;
    return (
      t.kind === 'prop' &&
      TILES.every((x, i) => x.kind !== 'prop' || x.region !== t.region || i === tile || g.owner[i] === g.turn)
    );
  };
  if (d.kind === 'buy') {
    const left = p.cash - d.price;
    return { choice: left >= keep || (completes(d.tile) && left >= 300), haggle: false };
  }
  if (d.kind === 'build') {
    const reserve = style === 'tycoon' ? 600 : 1200;
    const ok = d.options.filter((o) => p.cash - o.cost >= reserve);
    const pick = ok[ok.length - 1];
    return { choice: !!pick, haggle: false, level: pick?.level };
  }
  if (d.kind === 'takeover') {
    const left = p.cash - d.price;
    return { choice: left >= keep * 1.5 && (completes(d.tile) || rng.chance(0.35)), haggle: false };
  }
  return { choice: true, haggle: g.opts.haggle && d.amount >= 300 && rng.chance(0.55) };
}

/** End the turn: doubles go again, otherwise the next player; rounds, seasons, draws and festivals. */
export function endTurn(g: Game, rng: SeededRng, rolledDoubles: boolean, ev: Event[]) {
  if (g.winner !== null) return;
  const p = g.players[g.turn]!;
  if (rolledDoubles && !p.out && p.jail === 0) {
    ev.push({ kind: 'again', who: g.turn });
    return;
  }
  g.doubles = 0;
  const n = g.players.length;
  let next = g.turn;
  let wrapped = false;
  for (let k = 0; k < n; k++) {
    next = (next + 1) % n;
    if (next === 0) wrapped = true;
    if (!g.players[next]!.out) break;
  }
  g.turn = next;
  if (!wrapped) return;
  g.round++;
  if (g.round > g.opts.rounds) return finish(g, ev, 'rounds');
  ev.push({ kind: 'round', round: g.round });
  newRound(g, rng, ev);
}

function newRound(g: Game, rng: SeededRng, ev: Event[]) {
  const r = g.round;
  if (g.opts.seasons && (r - 1) % STEP_ROUNDS.season === 0) {
    g.season = SEASON_ORDER[Math.floor((r - 1) / STEP_ROUNDS.season) % 3]!;
    ev.push({ kind: 'season', season: g.season });
  }
  if (g.opts.lottery && (r - 1) % STEP_ROUNDS.lottery === 0) {
    const number = rng.int(0, 99);
    const winners = g.players
      .map((p, i) => ({ p, i }))
      .filter((x) => !x.p.out && x.p.ticket === number)
      .map((x) => x.i);
    const amount = winners.length ? Math.floor(g.lotteryPot / winners.length) : 0;
    for (const w of winners) g.players[w]!.cash += amount;
    ev.push({ kind: 'lottery', number, winners, amount });
    if (winners.length) g.lotteryPot = LOTTERY_SEED;
    for (const p of g.players) p.ticket = null;
  }
  const alive = g.players.map((p, i) => ({ p, i })).filter((x) => !x.p.out);
  if (g.opts.songkran && r % 5 === 0) {
    ev.push({ kind: 'festival', name: 'songkran' });
    for (const { p, i } of alive) {
      if (p.jail > 0) continue;
      move(g, i, rng.int(1, 3), ev);
    }
  }
  if (g.opts.angpao && r % 6 === 0) {
    ev.push({ kind: 'festival', name: 'angpao' });
    const poorest = alive.reduce((a, b) => (worth(g, b.i) < worth(g, a.i) ? b : a));
    for (const { p, i } of alive) {
      const amount = i === poorest.i ? 1500 : 500;
      p.cash += amount;
      ev.push({ kind: 'gain', who: i, amount, why: 'angpao' });
    }
  }
  if (g.opts.loykratong && r % 4 === 2) {
    ev.push({ kind: 'festival', name: 'loykratong' });
    const lucky = rng.pick(alive);
    lucky.p.cash += 1000;
    ev.push({ kind: 'gain', who: lucky.i, amount: 1000, why: 'loykratong' });
  }
}

function finish(g: Game, ev: Event[], reason: EndReason, who?: number) {
  const best = who ?? g.players.map((_, i) => i).reduce((a, b) => (worth(g, b) > worth(g, a) ? b : a));
  g.winner = best;
  g.endReason = reason;
  ev.push({ kind: 'end', winner: best, reason });
}

/** Final order: the winner first, then richest first, the bankrupt last. */
export function ranking(g: Game): number[] {
  return g.players
    .map((_, i) => i)
    .sort((a, b) => (b === g.winner ? 1 : 0) - (a === g.winner ? 1 : 0) || worth(g, b) - worth(g, a));
}
