import { Box, Circle, Polygon, World, type Body, type Contact } from 'planck';
import { createRng } from '@/core/services/rng';
import type { Level, Pt } from './levels';

/**
 * One try at a level: the world stands still while the player draws, then the line becomes a
 * solid, heavy net, gravity switches on and the mosquitoes come. Units: the level is 10 wide
 * and y points up. Runs in fixed steps from a seed, so the same stroke always ends the same way.
 */
export const WIDTH = 10;
export const TOP = 9.4;
export const STEP_MS = 1000 / 60;
export const HOLD_MS = 8000;
export const CAT_R = 0.48;
export const DURIAN_R = 0.55;
export const LINE_R = 0.085;
/** Points closer than this are not worth keeping. */
export const MIN_GAP = 0.16;
const MAX_POINTS = 130;
const SPAWN_MS = 150;
const SPEED = 5;

export interface Mods {
  swarm: boolean;
  wind: boolean;
  giant: boolean;
}
export type Loss = 'bitten' | 'prick' | 'splash' | 'fell';
type Tag =
  | { kind: 'solid' | 'line' | 'crate' | 'plank' }
  | { kind: 'cat' }
  | { kind: 'durian' | 'spikes' }
  | { kind: 'water' }
  | { kind: 'bug'; bug: Bug };
export interface Bug {
  body: Body;
  r: number;
  phase: number;
  /** Bounced off something: back away until then. */
  dazed: number;
}
export type SimEvent = { type: 'bump'; x: number; y: number; hard: boolean } | { type: 'end' };

const tagOf = (b: Body) => b.getUserData() as Tag;

export class Sim {
  readonly world = new World({ gravity: { x: 0, y: -10 } });
  readonly cat: Body;
  readonly crates: Body[] = [];
  readonly planks: Body[] = [];
  readonly durians: Body[] = [];
  bugs: Bug[] = [];
  line: Body | null = null;
  /** The stroke, in the line's own frame once it is solid. */
  points: Pt[] = [];
  ms = 0;
  state: 'draw' | 'run' | 'won' | 'lost' = 'draw';
  loss: Loss | null = null;
  /** Sideways push right now, −1 to 1. */
  wind = 0;
  private events: SimEvent[] = [];
  private spawned = 0;
  private readonly rng;
  private readonly total: number;

  constructor(
    readonly level: Level,
    private readonly mods: Mods,
    seed: number,
  ) {
    this.rng = createRng(seed);
    this.total = Math.round(level.bugs * (mods.swarm ? 1.7 : 1));
    for (const [x0, y0, x1, y1] of level.solids) this.fixed(x0, y0, x1, y1, { kind: 'solid' });
    for (const pts of level.slopes ?? []) {
      const b = this.world.createBody({ type: 'static' });
      b.createFixture({ shape: new Polygon(pts.map(([x, y]) => ({ x, y }))), friction: 0.5 });
      b.setUserData({ kind: 'solid' } satisfies Tag);
    }
    for (const [x0, y0, x1, y1] of level.spikes ?? []) this.fixed(x0, y0, x1, y1, { kind: 'spikes' });
    for (const [x0, y0, x1, y1] of level.water ?? []) this.fixed(x0, y0, x1, y1, { kind: 'water' }, true);
    // Side walls, so nothing leaves the picture sideways
    this.fixed(-1, -3, 0, 30, { kind: 'solid' });
    this.fixed(WIDTH, -3, WIDTH + 1, 30, { kind: 'solid' });
    for (const [x, y, s = 0.9] of level.crates ?? [])
      this.crates.push(this.block(x, y, s / 2, s / 2, 0.5, 'crate'));
    for (const [x, y, len] of level.planks ?? [])
      this.planks.push(this.block(x, y, len / 2, 0.11, 0.6, 'plank'));
    for (const [x, y] of level.durians ?? [])
      this.durians.push(this.ball(x, y, DURIAN_R, 1.6, { kind: 'durian' }));
    this.cat = this.ball(level.cat[0], level.cat[1], CAT_R, 1, { kind: 'cat' });
    this.cat.setAngularDamping(3);
    this.world.on('begin-contact', (c: Contact) => this.touch(c));
  }

  private fixed(x0: number, y0: number, x1: number, y1: number, tag: Tag, sensor = false) {
    const b = this.world.createBody({ type: 'static', position: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } });
    b.createFixture({ shape: new Box((x1 - x0) / 2, (y1 - y0) / 2), friction: 0.7, isSensor: sensor });
    b.setUserData(tag);
  }
  private block(x: number, y: number, hw: number, hh: number, density: number, kind: 'crate' | 'plank') {
    const b = this.world.createBody({ type: 'dynamic', position: { x, y } });
    b.createFixture({ shape: new Box(hw, hh), density, friction: 0.6 });
    b.setUserData({ kind } satisfies Tag);
    return b;
  }
  private ball(x: number, y: number, r: number, density: number, tag: Tag) {
    const b = this.world.createBody({ type: 'dynamic', position: { x, y }, bullet: true });
    b.createFixture({ shape: new Circle(r), density, friction: 0.6, restitution: 0.05 });
    b.setUserData(tag);
    return b;
  }

  /** May the pen go from a to b? Never through ground, things or the cat. */
  clear(a: Pt, b: Pt): boolean {
    if (!this.open(b)) return false;
    let hit = false;
    this.world.rayCast({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }, (fixture) => {
      if (tagOf(fixture.getBody()).kind === 'water') return -1;
      hit = true;
      return 0;
    });
    return !hit;
  }
  /** Is there room for the pen here? */
  open([x, y]: Pt): boolean {
    if (x < LINE_R || x > WIDTH - LINE_R || y > TOP || y < 0) return false;
    let free = true;
    const near = {
      lowerBound: { x: x - LINE_R, y: y - LINE_R },
      upperBound: { x: x + LINE_R, y: y + LINE_R },
    };
    this.world.queryAABB(near, (f) => {
      if (tagOf(f.getBody()).kind === 'water') return true;
      const samples: Pt[] = [
        [x, y],
        [x - LINE_R, y],
        [x + LINE_R, y],
        [x, y - LINE_R],
        [x, y + LINE_R],
      ];
      if (samples.some(([px, py]) => f.testPoint({ x: px, y: py }))) free = false;
      return free;
    });
    return free;
  }

  /** The pen is lifted: make the stroke solid and let everything go. */
  release(stroke: readonly Pt[]): boolean {
    if (this.state !== 'draw') return false;
    const pts = thin(stroke, MAX_POINTS);
    if (pts.length < 2) return false;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const body = this.world.createBody({
      type: 'dynamic',
      position: { x: cx, y: cy },
      angularDamping: 0.4,
      bullet: true,
    });
    body.setUserData({ kind: 'line' } satisfies Tag);
    this.points = pts.map(([x, y]) => [x - cx, y - cy]);
    const look = { density: 1.3, friction: 0.6, restitution: 0 };
    this.points.forEach(([x, y], i) => {
      body.createFixture({ shape: new Circle({ x, y }, LINE_R), ...look });
      const n = this.points[i + 1];
      if (!n) return;
      const len = Math.hypot(n[0] - x, n[1] - y);
      const mid = { x: (x + n[0]) / 2, y: (y + n[1]) / 2 };
      body.createFixture({ shape: new Box(len / 2, LINE_R, mid, Math.atan2(n[1] - y, n[0] - x)), ...look });
    });
    this.line = body;
    this.state = 'run';
    return true;
  }

  private spawn() {
    const jar = this.level.jars[this.spawned % this.level.jars.length]!;
    const giant = this.mods.giant && this.spawned === 1;
    const r = giant ? 0.34 : 0.13;
    this.spawned++;
    const body = this.world.createBody({
      type: 'dynamic',
      position: { x: jar[0] + this.rng.range(-0.15, 0.15), y: jar[1] + this.rng.range(-0.1, 0.2) },
      gravityScale: 0,
      fixedRotation: true,
      bullet: true,
    });
    // Mosquitoes pass through each other but nothing else.
    body.createFixture({
      shape: new Circle(r),
      density: giant ? 3 : 9,
      friction: 0.1,
      restitution: 0.5,
      filterGroupIndex: -1,
    });
    const bug: Bug = { body, r, phase: this.rng.range(0, 6.28), dazed: 0 };
    body.setUserData({ kind: 'bug', bug } satisfies Tag);
    this.bugs.push(bug);
  }

  private touch(c: Contact) {
    if (this.state !== 'run') return;
    const a = tagOf(c.getFixtureA().getBody());
    const b = tagOf(c.getFixtureB().getBody());
    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const) {
      if (x.kind === 'cat') {
        if (y.kind === 'bug') this.lose('bitten');
        else if (y.kind === 'durian' || y.kind === 'spikes') this.lose('prick');
        else if (y.kind === 'water') this.lose('splash');
      }
      if (x.kind === 'bug' && y.kind !== 'bug' && y.kind !== 'water' && y.kind !== 'cat') {
        x.bug.dazed = this.ms + this.rng.range(120, 380);
        const p = x.bug.body.getPosition();
        if (y.kind === 'line') this.events.push({ type: 'bump', x: p.x, y: p.y, hard: x.bug.r > 0.2 });
      }
    }
  }
  private lose(why: Loss) {
    if (this.state !== 'run') return;
    this.state = 'lost';
    this.loss = why;
    this.events.push({ type: 'end' });
  }

  /** One fixed step. After the end the world keeps moving, so the picture does not freeze. */
  step(): SimEvent[] {
    if (this.state === 'draw') return [];
    this.ms += STEP_MS;
    const live = this.state === 'run';
    if (live && this.spawned < this.total && this.ms > 250 + this.spawned * SPAWN_MS) this.spawn();
    // Gusts of 1.2 s from either side, every 2.4 s
    const gust = (this.ms % 2400) / 1200;
    this.wind =
      this.mods.wind && gust < 1 ? Math.sin(gust * Math.PI) * (Math.floor(this.ms / 2400) % 2 ? -1 : 1) : 0;
    if (this.wind && this.line)
      for (const b of [this.line, ...this.crates])
        b.applyForceToCenter({ x: this.wind * b.getMass() * 1.5, y: 0 }, true);
    const home = this.cat.getPosition();
    for (const g of this.bugs) {
      const p = g.body.getPosition();
      const v = g.body.getLinearVelocity();
      const away = this.state === 'won' || this.ms < g.dazed;
      const wobble = Math.sin(this.ms / 170 + g.phase) * 0.75 + Math.sin(this.ms / 610 + g.phase * 2) * 0.55;
      const a = Math.atan2(home.y - p.y, home.x - p.x) + wobble + (away ? Math.PI : 0);
      const speed = SPEED * (g.r > 0.2 ? 0.85 : 1);
      const m = g.body.getMass();
      g.body.applyForceToCenter(
        { x: (Math.cos(a) * speed - v.x) * m * 9, y: (Math.sin(a) * speed - v.y) * m * 9 },
        true,
      );
    }
    this.world.step(STEP_MS / 1000, 8, 3);
    if (this.state === 'run') {
      if (home.y < -1) this.lose('fell');
      else if (this.ms >= HOLD_MS) {
        this.state = 'won';
        this.events.push({ type: 'end' });
      }
    }
    const out = this.events;
    this.events = [];
    return out;
  }
}

export const lengthOf = (pts: readonly Pt[]) =>
  pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);

/** Drop points that bend nothing, then thin evenly if there are still too many. */
export function thin(pts: readonly Pt[], most: number): Pt[] {
  const keep = (from: number, to: number, eps: number): Pt[] => {
    const a = pts[from]!;
    const b = pts[to]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let far = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const p = pts[i]!;
      const d = len
        ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len
        : Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (d > far) [far, at] = [d, i];
    }
    return far > eps ? [...keep(from, at, eps), ...keep(at, to, eps)] : [a];
  };
  if (pts.length < 2) return [...pts];
  for (let eps = 0.03; ; eps *= 1.5) {
    const out = [...keep(0, pts.length - 1, eps), pts[pts.length - 1]!];
    if (out.length <= most) return out;
  }
}

/**
 * Take the pen towards a point in small steps, adding to `pts`. It stops at whatever is in the
 * way and carries on once the finger is past it. Returns false when the rope runs out.
 */
export function penTo(sim: Sim, pts: Pt[], to: Pt, most: number): boolean {
  const from = pts[pts.length - 1];
  if (!from) {
    if (sim.open(to)) pts.push(to);
    return true;
  }
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.1);
  let rope = lengthOf(pts);
  for (let i = 1; i <= n; i++) {
    const p: Pt = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n];
    const last = pts[pts.length - 1]!;
    const d = Math.hypot(p[0] - last[0], p[1] - last[1]);
    if (d < MIN_GAP) continue;
    if (rope + d > most) return false;
    if (!sim.clear(last, p)) continue;
    pts.push(p);
    rope += d;
  }
  return true;
}
