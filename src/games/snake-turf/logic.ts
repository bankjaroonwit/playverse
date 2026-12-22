import type { SeededRng } from '@/core/services';

/**
 * Snake Turf: pure rules, no DOM. Units are "cells" (the arena is 20 wide).
 * One button: pressing flips the side a snake curves to; while held it goes straight and fast.
 */
export const W = 20;
/** Half a body's width. */
export const R = 0.52;
export const STEP = 0.25;
export const START_LEN = 5;
export const MIN_LEN = 3.5;
export const MAX_LEN = 42;
export const GROW = 0.6;
export const DASH = 1.5;
/** Tail burnt per second of dashing. */
export const BURN = 0.8;
export const RADIUS = 1.75;
export const RESPAWN_S = 1.6;
export const SHIELD_S = 2;
export const FOOD_N = 16;
export const GOLD_PTS = 5;
export const KILL_PTS = 10;
export const ZONE_R = 3.1;
export const ZONE_FIRST_S = 6;
export const ZONE_S = 12;
export const ZONE_TICK_S = 0.5;
/** Everything counts double at the end. */
export const RUSH_S = 15;
export const FLIP_EVERY_S = 10;
export const FLIP_WARN_S = 1.5;
/** How far the walls come in, as a share of the arena's width and height per side. */
export const SQUEEZE = 0.2;

export type Pace = 'chill' | 'normal' | 'crazy';
export const SPEED: Record<Pace, number> = { chill: 4.6, normal: 5.8, crazy: 7.2 };

export interface Mods {
  wrap: boolean;
  flip: boolean;
  poison: boolean;
  squeeze: boolean;
}
export interface Pt {
  x: number;
  y: number;
}
export interface Food extends Pt {
  id: number;
  kind: 'bean' | 'gold' | 'poison';
  hue: number;
}
export interface Snake extends Pt {
  dir: number;
  /** The side it curves to: 1 clockwise, -1 anticlockwise. */
  side: 1 | -1;
  held: boolean;
  /** Newest first. */
  trail: Pt[];
  len: number;
  dead: number;
  shield: number;
  score: number;
  kills: number;
  deaths: number;
  best: number;
}
export type How = 'wall' | 'body' | 'head';
export type Ev =
  | { type: 'eat'; i: number; x: number; y: number; kind: Food['kind']; n: number; hue: number }
  | { type: 'die'; i: number; by: number | null; how: How; body: Pt[] }
  | { type: 'kill'; i: number; n: number }
  | { type: 'spawn'; i: number }
  | { type: 'zone' }
  | { type: 'hold'; i: number; n: number }
  | { type: 'gold'; x: number; y: number }
  | { type: 'flipWarn' }
  | { type: 'flip' }
  | { type: 'rush' }
  | { type: 'time' };

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class Arena {
  snakes: Snake[] = [];
  food: Food[] = [];
  zone: { x: number; y: number; t: number; holder: number | null; crowded: boolean; acc: number } | null =
    null;
  t = 0;
  over = false;
  private ids = 0;
  private nextZone = ZONE_FIRST_S;
  private nextGold = 7;
  private nextFlip = FLIP_EVERY_S;
  private warned = false;
  private rushed = false;

  constructor(
    private rng: SeededRng,
    readonly h: number,
    n: number,
    readonly mods: Mods,
    readonly speed: number,
    readonly length: number,
  ) {
    for (let i = 0; i < n; i++) {
      this.snakes.push({
        x: 0,
        y: 0,
        dir: 0,
        side: 1,
        held: false,
        trail: [],
        len: START_LEN,
        dead: 0,
        shield: 0,
        score: 0,
        kills: 0,
        deaths: 0,
        best: START_LEN,
      });
      this.spawn(i);
    }
    this.stock();
  }

  get left() {
    return Math.max(0, this.length - this.t);
  }
  get mult() {
    return this.left <= RUSH_S ? 2 : 1;
  }

  /** Where it's safe right now. */
  box(): Box {
    const k = this.mods.squeeze ? Math.max(0, Math.min(1, (this.t / this.length - 0.2) / 0.7)) * SQUEEZE : 0;
    return { x0: W * k, y0: this.h * k, x1: W * (1 - k), y1: this.h * (1 - k) };
  }

  dist(a: Pt, b: Pt) {
    let dx = Math.abs(a.x - b.x);
    let dy = Math.abs(a.y - b.y);
    if (this.mods.wrap) {
      const q = this.box();
      dx = Math.min(dx, Math.abs(q.x1 - q.x0 - dx));
      dy = Math.min(dy, Math.abs(q.y1 - q.y0 - dy));
    }
    return Math.hypot(dx, dy);
  }

  private spot(margin: number): Pt {
    const q = this.box();
    return {
      x: this.rng.range(q.x0 + margin, q.x1 - margin),
      y: this.rng.range(q.y0 + margin, q.y1 - margin),
    };
  }

  /** The roomiest of a few random places, facing the middle. */
  private spawn(i: number) {
    const s = this.snakes[i]!;
    let best: Pt = { x: W / 2, y: this.h / 2 };
    let room = -1;
    for (let k = 0; k < 14; k++) {
      const p = this.spot(4);
      let d = 99;
      this.snakes.forEach((o, j) => {
        if (j === i || o.dead > 0) return;
        for (const b of [o, ...o.trail]) d = Math.min(d, this.dist(p, b));
      });
      if (d > room) {
        room = d;
        best = p;
      }
    }
    const dir = Math.atan2(this.h / 2 - best.y, W / 2 - best.x);
    Object.assign(s, best, { dir, len: START_LEN, dead: 0, shield: SHIELD_S, trail: [] });
  }

  private add(kind: Food['kind'], p: Pt) {
    this.food.push({ ...p, id: ++this.ids, kind, hue: this.rng.int(0, 5) });
  }
  private stock() {
    const count = (k: Food['kind']) => this.food.filter((f) => f.kind === k).length;
    for (let k = count('bean'); k < FOOD_N; k++) this.add('bean', this.spot(1));
    if (this.mods.poison) for (let k = count('poison'); k < 4; k++) this.add('poison', this.spot(1.5));
  }

  press(i: number) {
    const s = this.snakes[i]!;
    if (s.held || this.over) return;
    s.held = true;
    s.side = s.side === 1 ? -1 : 1;
  }
  release(i: number) {
    this.snakes[i]!.held = false;
  }
  dashing(s: Snake) {
    return s.held && s.len > MIN_LEN;
  }

  step(dt: number): Ev[] {
    const evs: Ev[] = [];
    // Small steps, so nothing jumps through a body after a dropped frame.
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let k = 0; k < n && !this.over; k++) this.tick(dt / n, evs);
    return evs;
  }

  private tick(dt: number, evs: Ev[]) {
    this.t += dt;
    const { snakes, mods } = this;
    const q = this.box();

    if (!this.rushed && this.left <= RUSH_S) {
      this.rushed = true;
      evs.push({ type: 'rush' });
    }
    if (mods.flip) {
      this.nextFlip -= dt;
      if (!this.warned && this.nextFlip <= FLIP_WARN_S) {
        this.warned = true;
        evs.push({ type: 'flipWarn' });
      }
      if (this.nextFlip <= 0) {
        this.nextFlip = FLIP_EVERY_S;
        this.warned = false;
        for (const s of snakes) s.side = s.side === 1 ? -1 : 1;
        evs.push({ type: 'flip' });
      }
    }

    // Move
    const doomed = new Map<number, { how: How; by: number | null }>();
    snakes.forEach((s, i) => {
      if (s.dead > 0) {
        s.dead -= dt;
        if (s.dead <= 0) {
          this.spawn(i);
          evs.push({ type: 'spawn', i });
        }
        return;
      }
      s.shield = Math.max(0, s.shield - dt);
      const dash = this.dashing(s);
      if (dash) s.len = Math.max(MIN_LEN, s.len - BURN * dt);
      const v = this.speed * (dash ? DASH : 1);
      if (!s.held) s.dir += (s.side * this.speed * dt) / RADIUS;
      s.x += Math.cos(s.dir) * v * dt;
      s.y += Math.sin(s.dir) * v * dt;
      if (mods.wrap) {
        const bw = q.x1 - q.x0;
        const bh = q.y1 - q.y0;
        s.x = q.x0 + ((((s.x - q.x0) % bw) + bw) % bw);
        s.y = q.y0 + ((((s.y - q.y0) % bh) + bh) % bh);
      } else {
        const out = s.x < q.x0 + R || s.x > q.x1 - R || s.y < q.y0 + R || s.y > q.y1 - R;
        if (out && s.shield > 0) {
          // Fresh snakes are turned round instead.
          s.x = Math.max(q.x0 + R, Math.min(q.x1 - R, s.x));
          s.y = Math.max(q.y0 + R, Math.min(q.y1 - R, s.y));
          s.dir = Math.atan2(this.h / 2 - s.y, W / 2 - s.x);
        } else if (out) doomed.set(i, { how: 'wall', by: null });
      }
      const last = s.trail[0];
      if (!last || Math.hypot(last.x - s.x, last.y - s.y) >= STEP) s.trail.unshift({ x: s.x, y: s.y });
      const keep = Math.ceil(s.len / STEP);
      if (s.trail.length > keep) s.trail.length = keep;
    });

    // Crashes: judged all at once, so head-on takes both.
    snakes.forEach((s, i) => {
      if (s.dead > 0 || s.shield > 0 || doomed.has(i)) return;
      snakes.forEach((o, j) => {
        if (i === j || o.dead > 0 || o.shield > 0 || doomed.get(i)) return;
        const at = this.dist(s, o) < R * 1.7 ? 0 : o.trail.findIndex((p) => this.dist(s, p) < R * 1.6);
        if (at >= 0) doomed.set(i, { how: at < 3 ? 'head' : 'body', by: j });
      });
    });
    // A head-on: whoever is touched head to head goes too.
    for (const [i, d] of [...doomed])
      if (d.how === 'head' && this.dist(snakes[i]!, snakes[d.by!]!) < R * 1.7 && !doomed.has(d.by!))
        doomed.set(d.by!, { how: 'head', by: i });
    for (const [i, d] of doomed) {
      const s = snakes[i]!;
      const body = [{ x: s.x, y: s.y }, ...s.trail];
      s.dead = RESPAWN_S;
      s.deaths++;
      evs.push({ type: 'die', i, by: d.by, how: d.how, body });
      for (let k = 0; k < body.length && this.food.length < 90; k += 4) {
        const p = body[k]!;
        this.add('bean', {
          x: Math.max(q.x0 + 0.5, Math.min(q.x1 - 0.5, p.x + this.rng.range(-0.4, 0.4))),
          y: Math.max(q.y0 + 0.5, Math.min(q.y1 - 0.5, p.y + this.rng.range(-0.4, 0.4))),
        });
      }
      if (d.by !== null && doomed.get(d.by)?.by !== i) {
        const n = KILL_PTS * this.mult;
        snakes[d.by]!.kills++;
        snakes[d.by]!.score += n;
        evs.push({ type: 'kill', i: d.by, n });
      }
      s.trail = [];
    }

    // Food: drifts to a nearby mouth
    this.nextGold -= dt;
    if (this.nextGold <= 0) {
      this.nextGold = 8;
      if (!this.food.some((f) => f.kind === 'gold')) {
        const p = this.spot(2);
        this.add('gold', p);
        evs.push({ type: 'gold', ...p });
      }
    }
    this.food = this.food.filter((f) => {
      if (f.x < q.x0 || f.x > q.x1 || f.y < q.y0 || f.y > q.y1) return false;
      for (const [i, s] of snakes.entries()) {
        if (s.dead > 0) continue;
        const d = this.dist(s, f);
        if (d < 0.85) {
          const n = f.kind === 'poison' ? 0 : (f.kind === 'gold' ? GOLD_PTS : 1) * this.mult;
          s.score += n;
          if (f.kind === 'poison') s.len = Math.max(MIN_LEN, s.len / 2);
          else s.len = Math.min(MAX_LEN, s.len + GROW * (f.kind === 'gold' ? 3 : 1));
          s.best = Math.max(s.best, s.len);
          evs.push({ type: 'eat', i, x: f.x, y: f.y, kind: f.kind, n, hue: f.hue });
          return false;
        }
        if (d < 1.7 && f.kind !== 'poison' && Math.hypot(s.x - f.x, s.y - f.y) < 1.7) {
          f.x += ((s.x - f.x) / d) * dt * 5;
          f.y += ((s.y - f.y) / d) * dt * 5;
        }
      }
      return true;
    });
    this.stock();

    // The golden patch: alone in it, you earn
    this.nextZone -= dt;
    if (this.nextZone <= 0) {
      this.nextZone = ZONE_S;
      const old = this.zone;
      let p = this.spot(ZONE_R + 0.8);
      for (let k = 0; old && k < 12 && Math.hypot(p.x - old.x, p.y - old.y) < 7; k++)
        p = this.spot(ZONE_R + 0.8);
      this.zone = { ...p, t: 0, holder: null, crowded: false, acc: 0 };
      evs.push({ type: 'zone' });
    }
    const z = this.zone;
    if (z) {
      z.t += dt;
      const m = ZONE_R + 0.2;
      z.x = Math.max(q.x0 + m, Math.min(q.x1 - m, z.x));
      z.y = Math.max(q.y0 + m, Math.min(q.y1 - m, z.y));
      const inside = snakes.flatMap((s, i) =>
        s.dead <= 0 && Math.hypot(s.x - z.x, s.y - z.y) < ZONE_R ? [i] : [],
      );
      const holder = inside.length === 1 ? inside[0]! : null;
      z.crowded = inside.length > 1;
      if (holder !== z.holder) z.acc = 0;
      z.holder = holder;
      if (holder !== null && (z.acc += dt) >= ZONE_TICK_S) {
        z.acc -= ZONE_TICK_S;
        snakes[holder]!.score += this.mult;
        evs.push({ type: 'hold', i: holder, n: this.mult });
      }
    }

    if (this.left <= 0) {
      this.over = true;
      evs.push({ type: 'time' });
    }
  }
}

/** A computer snake: looks about a second ahead along each thing it could do. */
export class Bot {
  private wait = 0;
  private tap = false;

  /** `skill` 0–1: how often it looks and how far. */
  constructor(
    private rng: SeededRng,
    private skill: number,
  ) {}

  think(a: Arena, i: number, dt: number) {
    const s = a.snakes[i]!;
    if (s.dead > 0) {
      a.release(i);
      return;
    }
    if (this.tap) {
      this.tap = false;
      a.release(i);
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.rng.range(0.08, 0.34 - this.skill * 0.22);

    const goal = this.goal(a, s);
    const other = s.side === 1 ? -1 : 1;
    const now = this.look(a, i, s.held ? 0 : s.side, goal) + 0.3; // rather not fidget
    const turn = s.held ? this.look(a, i, s.side, goal) : this.look(a, i, other, goal);
    const dash = s.held ? -Infinity : this.look(a, i, 0, goal) - (s.len < 6 ? 0.6 : 0);
    if (now >= turn && now >= dash) return;
    if (s.held) a.release(i);
    else {
      a.press(i);
      this.tap = turn >= dash;
    }
  }

  private goal(a: Arena, s: Snake): Pt {
    let best: Pt = { x: W / 2, y: a.h / 2 };
    let worth = -Infinity;
    for (const f of a.food) {
      if (f.kind === 'poison') continue;
      const v = (f.kind === 'gold' ? 9 : 0) - a.dist(s, f);
      if (v > worth) {
        worth = v;
        best = f;
      }
    }
    const z = a.zone;
    if (z && !z.crowded && 6 - a.dist(s, z) > worth) best = z;
    return best;
  }

  private look(a: Arena, i: number, side: number, goal: Pt) {
    const s = a.snakes[i]!;
    const q = a.box();
    const dt = 0.07;
    const n = Math.round(9 + this.skill * 9);
    const v = a.speed * (side === 0 && s.len > MIN_LEN ? DASH : 1);
    const p = { x: s.x, y: s.y };
    let dir = s.dir;
    let near = 99;
    for (let k = 0; k < n; k++) {
      dir += (side * a.speed * dt) / RADIUS;
      p.x += Math.cos(dir) * v * dt;
      p.y += Math.sin(dir) * v * dt;
      const wall =
        !a.mods.wrap && (p.x < q.x0 + 0.8 || p.x > q.x1 - 0.8 || p.y < q.y0 + 0.8 || p.y > q.y1 - 0.8);
      const hit =
        wall ||
        a.snakes.some(
          (o, j) =>
            j !== i &&
            o.dead <= 0 &&
            (a.dist(p, o) < 1.7 || o.trail.some((b, m) => m % 2 === 0 && a.dist(p, b) < 1.15)),
        ) ||
        a.food.some((f) => f.kind === 'poison' && a.dist(p, f) < 0.9);
      if (hit) return -100 + k * 4;
      near = Math.min(near, a.dist(p, goal) + k * 0.12);
    }
    return -near;
  }
}
