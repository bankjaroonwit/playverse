import type { SeededRng } from '@/core/services';

/** Sides of a tile, clockwise: 0 top, 1 right, 2 bottom, 3 left. */
export type Side = 0 | 1 | 2 | 3;
export type Kind = 'straight' | 'elbow' | 'cross' | 'rock';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type EventKind = 'quake' | 'dark' | 'surge';

export interface Mods {
  rust: boolean;
  quake: boolean;
  dark: boolean;
  surge: boolean;
}

export interface Tile {
  kind: Kind;
  /** Quarter turns clockwise at the start. */
  rot: number;
  star: boolean;
  /** Rusted solid: never turns. */
  stuck: boolean;
}

export interface Trouble {
  at: number;
  kind: EventKind;
  /** Quake only: the order in which tiles are considered. */
  order: number[];
}

export interface Stage {
  cols: number;
  rows: number;
  tiles: Tile[];
  /** Water enters the top of this column and must leave the bottom of `drain`. */
  source: number;
  drain: number;
  headMs: number;
  tileMs: number;
  troubles: Trouble[];
  /** One route that works and passes every star (used to prove the stage can be solved). */
  solution: { i: number; rot: number }[];
}

export const TILE_PTS = 10;
export const STAR_PTS = 50;
export const CROSS_PTS = 30;
export const FIRST_PTS = 100;
export const STARS = 3;
export const RUSH_TILE_MS = 110;
export const WARN_MS = 1300;
export const DARK_MS = 3500;
export const SURGE_MS = 3000;
export const SURGE_X = 2.2;
const QUAKE_TILES = 6;

const opposite = (s: Side) => ((s + 2) % 4) as Side;

/** Where water that enters a tile by `from` comes out, or null if there is no opening there. */
export function exitOf(kind: Kind, rot: number, from: Side): Side | null {
  if (kind === 'rock') return null;
  if (kind === 'cross') return opposite(from);
  const r = ((rot % 4) + 4) % 4;
  if (kind === 'straight') return from % 2 === r % 2 ? opposite(from) : null;
  // An elbow at rot r joins side r and the next one clockwise.
  if (from === r) return ((r + 1) % 4) as Side;
  if (from === (r + 1) % 4) return r as Side;
  return null;
}

/** The neighbouring tile on a side, or null outside the board. */
export function neighbour(cols: number, rows: number, i: number, s: Side): number | null {
  const x = (i % cols) + (s === 1 ? 1 : s === 3 ? -1 : 0);
  const y = Math.floor(i / cols) + (s === 2 ? 1 : s === 0 ? -1 : 0);
  return x < 0 || y < 0 || x >= cols || y >= rows ? null : y * cols + x;
}

const sideTo = (cols: number, a: number, b: number): Side =>
  b === a - cols ? 0 : b === a + 1 ? 1 : b === a + cols ? 2 : 3;

/** A winding route from the top of `source` to the bottom of `drain`, at least `want` long if it fits. */
function makeRoute(rng: SeededRng, cols: number, rows: number, source: number, drain: number, want: number) {
  const bend = rng.int(0, rows - 1);
  const route: number[] = [];
  for (let y = 0; y <= bend; y++) route.push(y * cols + source);
  for (let x = source; x !== drain;) {
    x += Math.sign(drain - x);
    route.push(bend * cols + x);
  }
  for (let y = bend + 1; y < rows; y++) route.push(y * cols + drain);

  // Push a two-tile piece of the route sideways into free tiles: two longer each time.
  for (let tries = 0; route.length < want && tries < 300; tries++) {
    const k = rng.int(0, route.length - 2);
    const a = route[k]!;
    const b = route[k + 1]!;
    const along = sideTo(cols, a, b);
    const side = ((along + (rng.chance(0.5) ? 1 : 3)) % 4) as Side;
    const a2 = neighbour(cols, rows, a, side);
    const b2 = neighbour(cols, rows, b, side);
    if (a2 === null || b2 === null || route.includes(a2) || route.includes(b2)) continue;
    route.splice(k + 1, 0, a2, b2);
  }
  return route;
}

const TROUBLE_GAP: Record<EventKind, [number, number]> = {
  quake: [9000, 13_000],
  dark: [9000, 13_000],
  surge: [9000, 14_000],
};

export function makeStage(
  rng: SeededRng,
  n: number,
  size: { cols: number; rows: number },
  difficulty: Difficulty,
  mods: Mods,
): Stage {
  const { cols, rows } = size;
  const count = cols * rows;
  const source = rng.int(0, cols - 1);
  let drain = rng.int(0, cols - 1);
  if (drain === source) drain = (source + rng.int(1, cols - 1)) % cols;
  const route = makeRoute(rng, cols, rows, source, drain, Math.max(12, Math.round(count * 0.38)));

  const tiles: Tile[] = Array.from({ length: count }, () => {
    const roll = rng.next();
    return {
      kind: roll < 0.58 ? 'elbow' : roll < 0.88 ? 'straight' : 'cross',
      rot: rng.int(0, 3),
      star: false,
      stuck: false,
    };
  });
  const solution = route.map((i, k) => {
    const from: Side = k ? sideTo(cols, i, route[k - 1]!) : 0;
    const to: Side = k + 1 < route.length ? sideTo(cols, i, route[k + 1]!) : 2;
    const straight = opposite(from) === to;
    tiles[i]!.kind = !straight ? 'elbow' : rng.chance(0.2) ? 'cross' : 'straight';
    const rot = straight ? from % 2 : (from + 1) % 4 === to ? from : to;
    return { i, rot };
  });
  const spare = rng.shuffle(tiles.map((_, i) => i).filter((i) => !route.includes(i)));
  for (const i of spare.splice(0, Math.min(5, n + 1))) tiles[i]!.kind = 'rock';
  for (const i of rng.shuffle(route.slice(1)).slice(0, STARS)) tiles[i]!.star = true;
  if (mods.rust) {
    const turns = (i: number) => tiles[i]!.kind !== 'cross';
    for (const s of rng.shuffle(solution.filter((x) => turns(x.i))).slice(0, 3))
      Object.assign(tiles[s.i]!, { rot: s.rot, stuck: true });
    for (const i of spare.filter(turns).slice(0, 4)) tiles[i]!.stuck = true;
  }

  const slow = { easy: 1.4, normal: 1, hard: 0.75 }[difficulty];
  const stage: Stage = {
    cols,
    rows,
    tiles,
    source,
    drain,
    headMs: Math.round((n === 0 ? 12_000 : 10_000) * slow),
    tileMs: Math.round(Math.max(800, 1700 - 150 * n) * slow),
    troubles: [],
    solution,
  };
  // Never hand out a stage that is already connected.
  for (;;) {
    const t = trace(
      stage,
      tiles.map((x) => x.rot),
      entry(stage),
    );
    if (!t.drained) break;
    tiles[rng.pick(t.cells.filter((i) => !tiles[i]!.stuck && tiles[i]!.kind !== 'cross'))]!.rot += 1;
  }

  for (const kind of ['quake', 'dark', 'surge'] as const) {
    if (!mods[kind]) continue;
    const [lo, hi] = TROUBLE_GAP[kind];
    for (let at = rng.int(6000, 11_000); at < 90_000; at += rng.int(lo, hi))
      stage.troubles.push({ at, kind, order: kind === 'quake' ? rng.shuffle(tiles.map((_, i) => i)) : [] });
  }
  stage.troubles.sort((a, b) => a.at - b.at);
  return stage;
}

export interface Entry {
  /** The tile water is about to enter; null is outside the board. */
  i: number | null;
  from: Side;
}
const entry = (s: Stage): Entry => ({ i: s.source, from: 0 });

/** Follow the pipes from a point: the dry tiles water would run through, and whether it gets to the tub. */
export function trace(
  s: Stage,
  rots: readonly number[],
  start: Entry,
): { cells: number[]; drained: boolean } {
  const cells: number[] = [];
  let at = start;
  // Each tile is passed at most twice (crossings), so this always ends.
  for (let guard = 0; guard <= s.tiles.length * 2 && at.i !== null; guard++) {
    const to = exitOf(s.tiles[at.i]!.kind, rots[at.i]!, at.from);
    if (to === null) break;
    cells.push(at.i);
    if (isDrain(s, at.i, to)) return { cells, drained: true };
    at = { i: neighbour(s.cols, s.rows, at.i, to), from: opposite(to) };
  }
  return { cells, drained: false };
}

const isDrain = (s: Stage, i: number, to: Side) => to === 2 && i === (s.rows - 1) * s.cols + s.drain;

export interface Fill {
  i: number;
  from: Side;
  to: Side;
}

export type Ev =
  | { type: 'water' }
  | { type: 'fill'; i: number; pts: number }
  | { type: 'star'; i: number }
  | { type: 'cross'; i: number }
  | { type: 'warn'; kind: EventKind }
  | { type: 'trouble'; kind: EventKind; cells: number[] }
  | { type: 'end'; drained: boolean; i: number | null; side: Side };

export interface View {
  rots: readonly number[];
  /** Tiles with water, the last one filling up to `prog`. */
  fills: readonly Fill[];
  prog: number;
  /** Time until water comes out of the tap; 0 once it runs. */
  waitMs: number;
  ahead: readonly number[];
  connected: boolean;
  rushing: boolean;
  dark: boolean;
  surge: boolean;
  pts: number;
  end: null | 'drain' | 'leak';
  /** Game time from the start of the stage to the end of the water. */
  clock: number;
}

/** One player's run at a stage. */
export class Flow {
  private rots: number[];
  private fills: Fill[] = [];
  private prog = 0;
  private clock = 0;
  private wait: number;
  private rushing = false;
  private pts = 0;
  private end: View['end'] = null;
  private nextTrouble = 0;
  private warned = 0;
  private darkUntil = 0;
  private surgeUntil = 0;
  private route!: { cells: number[]; drained: boolean };

  constructor(readonly stage: Stage) {
    this.rots = stage.tiles.map((t) => t.rot);
    this.wait = stage.headMs;
    this.retrace();
  }

  private head(): Entry {
    const last = this.fills[this.fills.length - 1];
    return last
      ? { i: neighbour(this.stage.cols, this.stage.rows, last.i, last.to), from: opposite(last.to) }
      : entry(this.stage);
  }

  private retrace() {
    const last = this.fills[this.fills.length - 1];
    this.route =
      last && isDrain(this.stage, last.i, last.to)
        ? { cells: [], drained: true }
        : trace(this.stage, this.rots, this.head());
  }

  private wet(i: number) {
    return this.fills.some((f) => f.i === i);
  }

  /** Turn a tile a quarter clockwise. Tiles holding water, rusty ones and rocks do not turn. */
  turn(i: number): boolean {
    const t = this.stage.tiles[i];
    if (!t || this.end || this.rushing || t.stuck || t.kind === 'rock' || t.kind === 'cross' || this.wet(i))
      return false;
    this.rots = this.rots.map((r, k) => (k === i ? r + 1 : r));
    this.retrace();
    return true;
  }

  /** Open the tap all the way: only once the pipes reach the tub. */
  rush(): boolean {
    if (this.end || this.rushing || !this.route.drained) return false;
    this.rushing = true;
    return true;
  }

  step(dt: number): Ev[] {
    const evs: Ev[] = [];
    if (this.end) return evs;
    this.clock += dt;
    this.runTroubles(evs);
    let left = dt;
    if (this.fills.length === 0) {
      this.wait = this.rushing ? 0 : this.wait - dt;
      if (this.wait > 0) return evs;
      left = this.rushing ? dt : -this.wait;
      this.wait = 0;
      evs.push({ type: 'water' });
      this.enter(evs);
    }
    const ms = this.rushing ? RUSH_TILE_MS : this.stage.tileMs / (this.clock < this.surgeUntil ? SURGE_X : 1);
    this.prog += left / ms;
    while (!this.end && this.prog >= 1) {
      this.prog -= 1;
      this.enter(evs);
    }
    if (this.end) this.prog = 1;
    return evs;
  }

  private enter(evs: Ev[]) {
    const last = this.fills[this.fills.length - 1];
    if (last && isDrain(this.stage, last.i, last.to)) {
      this.end = 'drain';
      this.pts *= 2;
      evs.push({ type: 'end', drained: true, i: last.i, side: 2 });
      return;
    }
    const { i, from } = this.head();
    const to = i === null ? null : exitOf(this.stage.tiles[i]!.kind, this.rots[i]!, from);
    if (i === null || to === null) {
      this.end = 'leak';
      evs.push({ type: 'end', drained: false, i: last?.i ?? null, side: last?.to ?? 0 });
      return;
    }
    const again = this.wet(i);
    this.fills = [...this.fills, { i, from, to }];
    let pts = TILE_PTS;
    if (again) {
      pts += CROSS_PTS;
      evs.push({ type: 'cross', i });
    } else if (this.stage.tiles[i]!.star) {
      pts += STAR_PTS;
      evs.push({ type: 'star', i });
    }
    this.pts += pts;
    evs.push({ type: 'fill', i, pts });
    this.retrace();
  }

  private runTroubles(evs: Ev[]) {
    if (this.rushing) return;
    const { troubles } = this.stage;
    while (this.warned < troubles.length && this.clock >= troubles[this.warned]!.at - WARN_MS)
      evs.push({ type: 'warn', kind: troubles[this.warned++]!.kind });
    while (this.nextTrouble < troubles.length && this.clock >= troubles[this.nextTrouble]!.at) {
      const { kind, order } = troubles[this.nextTrouble++]!;
      let cells: number[] = [];
      if (kind === 'dark') this.darkUntil = this.clock + DARK_MS;
      else if (kind === 'surge') this.surgeUntil = this.clock + SURGE_MS;
      else {
        // Never the tile water enters next: that would be a leak nobody could stop.
        const next = this.head().i;
        cells = order
          .filter((i) => {
            const t = this.stage.tiles[i]!;
            return i !== next && !t.stuck && (t.kind === 'elbow' || t.kind === 'straight') && !this.wet(i);
          })
          .slice(0, QUAKE_TILES);
        this.rots = this.rots.map((r, i) => (cells.includes(i) ? r + 1 : r));
        this.retrace();
      }
      evs.push({ type: 'trouble', kind, cells });
    }
  }

  view(): View {
    return {
      rots: this.rots,
      fills: this.fills,
      prog: Math.min(1, this.prog),
      waitMs: Math.max(0, this.wait),
      ahead: this.route.cells,
      connected: this.route.drained,
      rushing: this.rushing,
      dark: !this.end && !this.rushing && this.clock < this.darkUntil,
      surge: !this.end && !this.rushing && this.clock < this.surgeUntil,
      pts: this.pts,
      end: this.end,
      clock: this.clock,
    };
  }
}

/** Same-screen race: whoever fills the tub first (both, on an exact tie). */
export function firstToDrain(ends: Record<string, View>): string[] {
  const done = Object.entries(ends).filter(([, v]) => v.end === 'drain');
  const best = Math.min(...done.map(([, v]) => v.clock));
  return done.filter(([, v]) => v.clock === best).map(([id]) => id);
}
