import type { SeededRng } from '@/core/services';

/** Field size in cells. Row 0 is the finish, the last row is the start. */
export const COLS = 9;
export const ROWS = 11;
export const START = ROWS - 1;

/** Tapping faster than this is ignored. */
export const HOP_S = 0.12;
export const DOWN_S = 1.15;
export const GOAL_PTS = 3;
export const CORN_PTS = 1;
/** Standing time needed to eat a corn cob. */
export const EAT_S = 0.6;
export const BARK_S = 3;
export const BITE_S = 4;
export const SLIP_CHANCE = 0.25;
export const SLIP_S = 0.14;

/** Train: lights flash first, then it storms through. */
export const WARN_S = 1.4;
export const TRAIN_V = 22;
export const TRAIN_LEN = 12;

export type Vehicle = 'car' | 'moto' | 'bus' | 'tuk' | 'icecream';
export const VEHICLE: Record<Vehicle, { len: number; min: number; max: number }> = {
  car: { len: 1.7, min: 2.2, max: 3.4 },
  moto: { len: 0.95, min: 3.8, max: 5 },
  bus: { len: 3, min: 1.5, max: 2 },
  tuk: { len: 1.3, min: 2.3, max: 3.2 },
  icecream: { len: 1.4, min: 1.1, max: 1.5 },
};
export const BOAT_LEN = 2.5;

/** Where a mover is depends only on time, so the computer can look ahead. */
export interface Mover {
  base: number;
  hue: number;
}

export type Lane =
  | { kind: 'start' | 'goal' | 'grass' }
  | { kind: 'road'; type: Vehicle; dir: 1 | -1; v: number; loop: number; movers: Mover[] }
  | { kind: 'canal'; dir: 1 | -1; v: number; loop: number; movers: Mover[] }
  | { kind: 'rail'; dir: 1 | -1; period: number; phase: number };

export type Traffic = 'chill' | 'normal' | 'crazy';
const SPEED: Record<Traffic, number> = { chill: 0.75, normal: 1, crazy: 1.3 };
/** Shortest gap between two vehicles, in seconds. */
const GAP_S: Record<Traffic, number> = { chill: 1.7, normal: 1.25, crazy: 0.95 };

const EDGE = 3;

export function moverX(l: { dir: 1 | -1; v: number; loop: number }, m: Mover, t: number): number {
  const x = (((m.base + l.dir * l.v * t) % l.loop) + l.loop) % l.loop;
  return x - EDGE;
}

/** Seconds into the train's cycle: below WARN_S the lights flash, then the train is on its way. */
export function trainClock(l: { period: number; phase: number }, t: number): number {
  return (t + l.phase) % l.period;
}

/** The stretch of track under the train, or null. */
export function trainSpan(
  l: { dir: 1 | -1; period: number; phase: number },
  t: number,
): [number, number] | null {
  const k = trainClock(l, t) - WARN_S;
  if (k < 0) return null;
  const head = k * TRAIN_V - 1;
  const tail = head - TRAIN_LEN;
  if (tail > COLS + 1) return null;
  return l.dir > 0 ? [tail, head] : [COLS - head, COLS - tail];
}

export function deadly(l: Lane, x: number, t: number, margin = 0.27): boolean {
  if (l.kind === 'road') {
    const reach = VEHICLE[l.type].len / 2 + margin;
    return l.movers.some((m) => Math.abs(moverX(l, m, t) - x) < reach);
  }
  if (l.kind === 'rail') {
    const s = trainSpan(l, t);
    return !!s && x > s[0] - margin && x < s[1] + margin;
  }
  if (l.kind === 'canal') return !boatAt(l, x, t);
  return false;
}

export function boatAt(l: Extract<Lane, { kind: 'canal' }>, x: number, t: number): Mover | null {
  return l.movers.find((m) => Math.abs(moverX(l, m, t) - x) < BOAT_LEN / 2) ?? null;
}

/** Would standing here from t for `s` seconds end badly? */
export function risky(l: Lane, x: number, t: number, s: number): boolean {
  if (l.kind === 'canal') return deadly(l, x, t + HOP_S) || deadly(l, x, t + HOP_S + 0.05);
  for (let k = 0.05; k <= s; k += 0.05) if (deadly(l, x, t + k, 0.35)) return true;
  return false;
}

function movers(rng: SeededRng, v: number, len: number, gapS: number, most: number) {
  // Room for the chicken itself, plus the time gap.
  const spacing = len + Math.max(1.5, 0.6 + v * gapS);
  const n = Math.max(1, Math.min(most, Math.floor((COLS + EDGE * 2 + 1) / spacing)));
  const loop = Math.max(COLS + EDGE * 2, n * spacing);
  const slack = loop / n - spacing;
  const shift = rng.range(0, loop);
  return {
    loop,
    movers: Array.from({ length: n }, (_, i) => ({
      base: (shift + (i * loop) / n + rng.range(0, slack)) % loop,
      hue: rng.int(0, 5),
    })),
  };
}

/** A fresh street: two grass strips to rest on, one railway, a canal most of the time, roads between. */
export function makeLanes(rng: SeededRng, traffic: Traffic): Lane[] {
  const canal = rng.chance(0.75);
  let kinds: ('road' | 'rail' | 'canal' | 'grass')[];
  do {
    kinds = rng.shuffle([
      'rail',
      canal ? 'canal' : 'road',
      'grass',
      'grass',
      'road',
      'road',
      'road',
      'road',
      'road',
    ] as const);
  } while (!playable(kinds));
  const types = rng.shuffle(['car', 'moto', 'bus', 'tuk', 'icecream', 'car'] as const);
  let k = 0;
  let dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
  const lanes = kinds.map((kind): Lane => {
    dir = dir > 0 ? -1 : 1;
    if (kind === 'grass') return { kind };
    if (kind === 'rail') {
      const period = rng.range(6, 8.5);
      return { kind, dir, period, phase: rng.range(0, period) };
    }
    if (kind === 'canal') {
      const v = rng.range(0.9, 1.4);
      return { kind, dir, v, ...movers(rng, v, BOAT_LEN, 0, 4) };
    }
    const type = types[k++ % types.length]!;
    const v = rng.range(VEHICLE[type].min, VEHICLE[type].max) * SPEED[traffic];
    return { kind, type, dir, v, ...movers(rng, v, VEHICLE[type].len, GAP_S[traffic], 5) };
  });
  return [{ kind: 'goal' }, ...lanes, { kind: 'start' }];
}

/** No more than three roads in a row, and the canal never touches the railway. */
export function playable(kinds: readonly string[]): boolean {
  const s = kinds.map((x) => (x === 'road' ? 'R' : x === 'rail' ? 'T' : x === 'canal' ? 'C' : 'G')).join('');
  return !/RRRR|GG|CT|TC/.test(s);
}

export interface Mods {
  rain: boolean;
  dark: boolean;
  dog: boolean;
  corn: boolean;
}

export type Fall = 'car' | 'train' | 'water' | 'dog';

export interface Hen {
  home: number;
  x: number;
  row: number;
  /** Seconds since the last hop. */
  since: number;
  /** Seconds standing on this row. */
  idle: number;
  /** Seconds until back on their feet, 0 when up. */
  down: number;
  fall: Fall | null;
  /** Where they were hit, for the flight. */
  from: { x: number; row: number; dir: number };
  slip: number;
  eat: number;
  best: number;
}

export interface Corn {
  row: number;
  x: number;
  id: number;
}

export type Ev =
  | { type: 'hop'; i: number }
  | { type: 'fall'; i: number; how: Fall; x: number; row: number }
  | { type: 'bump'; i: number; by: number }
  | { type: 'slip'; i: number }
  | { type: 'close'; i: number }
  | { type: 'row'; i: number }
  | { type: 'bark'; i: number }
  | { type: 'corn'; i: number; x: number; row: number }
  | { type: 'warn'; row: number }
  | { type: 'goal'; i: number };

export const homeX = (i: number, n: number) => (COLS * (i + 1)) / (n + 1);

/** One race over one street. Pure: everything moves through step() and press(). */
export class Race {
  t = 0;
  winner: number | null = null;
  readonly lanes: Lane[];
  readonly hens: Hen[];
  corns: Corn[] = [];
  private readonly rng: SeededRng;
  private readonly mods: Mods;
  private nextCorn = 1.5;
  private seq = 0;

  constructor(rng: SeededRng, lanes: Lane[], n: number, mods: Mods) {
    this.rng = rng;
    this.lanes = lanes;
    this.mods = mods;
    this.hens = Array.from({ length: n }, (_, i) => ({
      home: homeX(i, n),
      x: homeX(i, n),
      row: START,
      since: 1,
      idle: 0,
      down: 0,
      fall: null,
      from: { x: 0, row: START, dir: 1 },
      slip: 0,
      eat: 0,
      best: START,
    }));
  }

  /** Traffic only (before the start signal). */
  idle(dt: number): Ev[] {
    const before = this.t;
    this.t += dt;
    return this.warnings(before);
  }

  press(i: number): Ev[] {
    const h = this.hens[i];
    if (!h || this.winner !== null || h.down > 0 || h.slip > 0 || h.since < HOP_S) return [];
    const evs: Ev[] = [];
    // A whisker away from being hit?
    const l = this.lanes[h.row]!;
    if (l.kind === 'road' || l.kind === 'rail') {
      for (let k = 0.02; k <= 0.2; k += 0.02)
        if (deadly(l, h.x, this.t + k)) {
          evs.push({ type: 'close', i });
          break;
        }
    }
    evs.push({ type: 'hop', i }, ...this.forward(i));
    if (this.mods.rain && this.winner === null && h.row > 0 && this.rng.chance(SLIP_CHANCE)) h.slip = SLIP_S;
    return evs;
  }

  private forward(i: number): Ev[] {
    const h = this.hens[i]!;
    const evs: Ev[] = [];
    h.row--;
    h.since = 0;
    h.idle = 0;
    h.eat = 0;
    if (h.row < h.best) {
      h.best = h.row;
      evs.push({ type: 'row', i });
    }
    if (h.row === 0) {
      this.winner = i;
      evs.push({ type: 'goal', i });
      return evs;
    }
    // Landing on somebody shoves them back a row.
    this.hens.forEach((o, j) => {
      if (j === i || o.down > 0 || o.row !== h.row || Math.abs(o.x - h.x) > 0.6) return;
      o.row = Math.min(START, o.row + 1);
      o.since = 0;
      o.idle = 0;
      o.slip = 0;
      o.eat = 0;
      evs.push({ type: 'bump', i: j, by: i });
    });
    return evs;
  }

  step(dt: number): Ev[] {
    const before = this.t;
    this.t += dt;
    const evs = this.warnings(before);
    if (this.winner !== null) return evs;

    this.hens.forEach((h, i) => {
      if (this.winner !== null) return;
      h.since += dt;
      if (h.down > 0) {
        h.down -= dt;
        if (h.down <= 0) Object.assign(h, { down: 0, fall: null, row: START, x: h.home, since: 1, idle: 0 });
        return;
      }
      h.idle += dt;
      if (h.slip > 0) {
        h.slip -= dt;
        if (h.slip <= 0) {
          h.slip = 0;
          evs.push({ type: 'slip', i }, ...this.forward(i));
          if (this.winner !== null) return;
        }
      }
      const l = this.lanes[h.row]!;
      // In the air for a moment: nothing can touch them until they land.
      if (h.since >= HOP_S * 0.6) {
        if (l.kind === 'canal') {
          if (h.since >= HOP_S) {
            if (!boatAt(l, h.x, this.t) || h.x < 0 || h.x > COLS)
              return void this.knock(evs, i, 'water', l.dir);
            h.x += l.dir * l.v * dt;
          }
        } else if (deadly(l, h.x, this.t)) {
          const dir = l.kind === 'road' || l.kind === 'rail' ? l.dir : 1;
          return void this.knock(evs, i, l.kind === 'rail' ? 'train' : 'car', dir);
        }
      }
      if (this.mods.dog && l.kind !== 'canal' && h.row !== START) {
        if (h.idle >= BARK_S && h.idle - dt < BARK_S) evs.push({ type: 'bark', i });
        if (h.idle >= BITE_S) return void this.knock(evs, i, 'dog', 1);
      }
      const c = this.corns.find((k) => k.row === h.row && Math.abs(k.x - h.x) < 0.6);
      if (c) {
        h.eat += dt;
        if (h.eat >= EAT_S) {
          h.eat = 0;
          this.corns = this.corns.filter((k) => k !== c);
          evs.push({ type: 'corn', i, x: c.x, row: c.row });
        }
      }
    });

    if (this.mods.corn && this.t >= this.nextCorn) {
      this.nextCorn = this.t + this.rng.range(3, 5);
      const h = this.rng.pick(this.hens);
      const rows = this.lanes
        .map((l, r) => (l.kind === 'road' && r < h.row && !this.corns.some((c) => c.row === r) ? r : -1))
        .filter((r) => r > 0);
      if (rows.length && this.corns.length < 3)
        this.corns.push({ id: ++this.seq, row: this.rng.pick(rows), x: h.x });
    }
    return evs;
  }

  private knock(evs: Ev[], i: number, how: Fall, dir: number) {
    const h = this.hens[i]!;
    evs.push({ type: 'fall', i, how, x: h.x, row: h.row });
    h.from = { x: h.x, row: h.row, dir };
    h.fall = how;
    h.down = DOWN_S;
    h.slip = 0;
    h.eat = 0;
    h.row = START;
  }

  private warnings(before: number): Ev[] {
    const evs: Ev[] = [];
    this.lanes.forEach((l, row) => {
      if (l.kind === 'rail' && trainClock(l, this.t) < trainClock(l, before)) evs.push({ type: 'warn', row });
    });
    return evs;
  }
}

/** A computer chicken: looks a moment ahead, hesitates like a person, and sometimes doesn't look. */
export class Bot {
  private wait: number;
  private readonly rng: SeededRng;
  private readonly nerve: number;

  constructor(rng: SeededRng, nerve: number) {
    this.rng = rng;
    this.nerve = nerve;
    this.wait = rng.range(0.3, 0.8);
  }

  think(race: Race, i: number, dt: number): boolean {
    const h = race.hens[i]!;
    if (h.down > 0) {
      this.wait = this.rng.range(0.25, 0.6);
      return false;
    }
    this.wait -= dt;
    if (h.row === 0) return false;
    const here = race.lanes[h.row]!;
    const next = race.lanes[h.row - 1]!;
    // Something's coming: hurry on. Slow chickens dawdle, but they don't stand and stare at a bus.
    const pushed = h.since > 0.2 && here.kind !== 'canal' && risky(here, h.x, race.t, 0.3);
    const drifting = here.kind === 'canal' && (h.x < 0.8 || h.x > COLS - 0.8);
    if (this.wait > 0 && !pushed && !drifting) return false;
    const clear = !risky(next, h.x, race.t, 0.55);
    const blind = next.kind !== 'canal' && this.rng.chance(0.01);
    if (clear || pushed || drifting || blind) {
      this.wait = this.rng.range(0.3, 0.9) / this.nerve;
      return true;
    }
    this.wait = 0.05;
    return false;
  }
}
