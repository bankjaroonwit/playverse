import type { SeededRng } from '@/core/services';
import { HOLES, type Hole, type Pt, type Rect } from './holes';

/**
 * Mini golf physics (pure apart from the seeded rng, unit-tested). Every player's ball
 * sits on the same course, so balls knock each other about. A shot is a pull-back
 * vector (0..1); the ball rolls with friction, bounces off walls, bumpers and the
 * windmill, sinks in the water (back to where it was hit from, +1 stroke) and drops
 * into the cup if it is not going too fast.
 */
export const FIELD = { W: 100, H: 160 } as const;
export const BALL_R = 2.6;
export const CUP_R = 4;
export const MAX_SPEED = 230;
const ROLL = 40;
const DRAG = 0.5;
const SAND = 5;
const ICE = 0.2;
const WALL_E = 0.75;
const SINK_SPEED = 140;
const BOOST = 320;
const WIND = 28;
export const SPINNER_LEN = 11;
const SPINNER_SPEED = 2.2;
export const PORTAL_R = 4.5;
const STOP = 2.5;
/** This long after a shot, the pads switch off and balls slow down harder. */
const LONG_ROLL_S = 10;

/** Troublemakers: one may take over a single stroke. */
export type ChaosKind = 'spinner' | 'wind' | 'ice' | 'bigCup' | 'tinyCup' | 'portals';
export const CHAOS_KINDS: readonly ChaosKind[] = ['spinner', 'wind', 'ice', 'bigCup', 'tinyCup', 'portals'];

export interface Ball {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** On the course yet (it appears on the tee at its first turn). */
  placed: boolean;
  holed: boolean;
  /** Course time it dropped in (for the drop animation). */
  holedAt: number;
  strokes: number;
  /** Where it was last hit from (the water sends it back there). */
  fromX: number;
  fromY: number;
  /** Course time it went into the water, while it waits to come back. */
  drownedAt: number | null;
  warpReadyAt: number;
  /** Set when another ball knocked it off its spot: the water then sends it back there, free. */
  knocked: boolean;
}

export type GolfEvent =
  | { kind: 'shot'; id: string; x: number; y: number; power: number }
  | { kind: 'wall'; x: number; y: number; power: number }
  | { kind: 'clack'; x: number; y: number; power: number }
  | { kind: 'bump'; x: number; y: number; power: number }
  | { kind: 'splash'; id: string; x: number; y: number }
  | { kind: 'respawn'; id: string; x: number; y: number }
  | { kind: 'warp'; id: string; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'boost'; x: number; y: number }
  | { kind: 'cup'; id: string; x: number; y: number; strokes: number };

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export function inRect(r: Rect, x: number, y: number) {
  return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
}

function outline(pts: readonly Pt[]): Seg[] {
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    return { ax: p[0], ay: p[1], bx: q[0], by: q[1] };
  });
}

export class Course {
  readonly hole: Hole;
  readonly segs: Seg[];
  readonly balls: Ball[];
  t = 0;
  chaos: ChaosKind | null = null;
  wind = { x: 0, y: 0 };
  private events: GolfEvent[] = [];
  private lastWallAt = new Map<string, number>();
  private lastBoostAt = -1;
  /** Course time of the latest shot. */
  private shotAt = 0;

  constructor(
    readonly holeIndex: number,
    ids: readonly string[],
    private readonly rng: SeededRng,
  ) {
    this.hole = HOLES[holeIndex]!;
    const h = this.hole;
    this.segs = [
      ...outline(h.shape),
      ...(h.islands ?? []).flatMap(outline),
      ...(h.walls ?? []).map(([ax, ay, bx, by]) => ({ ax, ay, bx, by })),
    ];
    this.balls = ids.map((id) => ({
      id,
      x: h.tee[0],
      y: h.tee[1],
      vx: 0,
      vy: 0,
      placed: false,
      holed: false,
      holedAt: 0,
      strokes: 0,
      fromX: h.tee[0],
      fromY: h.tee[1],
      drownedAt: null,
      warpReadyAt: 0,
      knocked: false,
    }));
  }

  drain(): GolfEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  ball(id: string) {
    return this.balls.find((b) => b.id === id)!;
  }

  get cupR() {
    return this.chaos === 'bigCup' ? 7.5 : this.chaos === 'tinyCup' ? 2.9 : CUP_R;
  }

  get portals(): [Pt, Pt] | null {
    return this.chaos === 'portals' ? [this.hole.spots[1], this.hole.spots[2]] : null;
  }

  /** The spinner's blades, if the troublemaker is out. */
  get spinner() {
    if (this.chaos !== 'spinner') return null;
    const [x, y] = this.hole.spots[0];
    return { x, y, len: SPINNER_LEN, angle: this.t * SPINNER_SPEED, speed: SPINNER_SPEED };
  }

  get windmill() {
    const w = this.hole.windmill;
    return w ? { x: w.x, y: w.y, len: w.len, angle: this.t * w.speed, speed: w.speed } : null;
  }

  setChaos(kind: ChaosKind | null) {
    this.chaos = kind;
    this.wind = { x: 0, y: 0 };
    if (kind === 'wind') {
      const a = this.rng.range(0, Math.PI * 2);
      this.wind = { x: Math.cos(a) * WIND, y: Math.sin(a) * WIND };
    }
  }

  /** Put a ball on the tee (beside any ball already there). */
  place(id: string) {
    const b = this.ball(id);
    if (b.placed) return;
    b.placed = true;
    const [x, y] = this.nearestSpot(this.hole.tee[0], this.hole.tee[1], b);
    b.x = x;
    b.y = y;
    b.fromX = x;
    b.fromY = y;
  }

  /** Take a ball off the course (picked up after too many strokes): it no longer gets in the way. */
  pickUp(id: string) {
    const b = this.ball(id);
    b.placed = false;
    b.vx = 0;
    b.vy = 0;
    b.drownedAt = null;
  }

  /**
   * The closest good resting spot to (x, y): on the course, off the walls, out of the water
   * and the cup, and not on another ball. Searches outward in rings.
   */
  private nearestSpot(x: number, y: number, self: Ball): [number, number] {
    for (let r = 0; r <= 45; r += 3) {
      const n = r === 0 ? 1 : Math.ceil((2 * Math.PI * r) / 3);
      const ring = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
      });
      // Sideways first (lined up on the tee), then further round the ring.
      ring.sort((p, q) => Math.abs(p[1] - y) - Math.abs(q[1] - y));
      for (const [px, py] of ring) if (this.goodSpot(px, py, self)) return [px, py];
    }
    return [x, y];
  }

  private goodSpot(x: number, y: number, self: Ball) {
    const h = this.hole;
    return (
      this.onCourse(x, y) &&
      this.insideish(x, y) &&
      this.free(x, y, self) &&
      !h.water?.some((r) => inRect(r, x, y)) &&
      Math.hypot(x - h.cup[0], y - h.cup[1]) > CUP_R + BALL_R * 2
    );
  }

  private free(x: number, y: number, self: Ball) {
    return this.balls.every(
      (o) => o === self || !o.placed || o.holed || Math.hypot(o.x - x, o.y - y) > BALL_R * 2.2,
    );
  }

  /** Not touching a wall. */
  private insideish(x: number, y: number) {
    return this.segs.every((s) => distToSeg(x, y, s).d > BALL_R + 0.5);
  }

  /** Hit a ball: pull is the shot vector, length 0..1. */
  shoot(id: string, px: number, py: number) {
    const b = this.ball(id);
    const len = Math.min(1, Math.hypot(px, py));
    if (len < 0.02 || b.holed) return;
    const k = (len * MAX_SPEED) / Math.hypot(px, py);
    b.fromX = b.x;
    b.fromY = b.y;
    b.vx = px * k;
    b.vy = py * k;
    b.knocked = false;
    b.strokes++;
    this.shotAt = this.t;
    this.events.push({ kind: 'shot', id, x: b.x, y: b.y, power: len });
  }

  /** A stroke that counts without a shot (the shot clock ran out). */
  penalty(id: string) {
    this.ball(id).strokes++;
  }

  /** Something still moving (or a ball on its way back from the water). */
  get busy() {
    return this.balls.some(
      (b) => b.placed && !b.holed && (b.drownedAt !== null || Math.hypot(b.vx, b.vy) > 0),
    );
  }

  update(dt: number) {
    const step = 1 / 240;
    let left = Math.min(0.05, dt);
    while (left > 1e-6) {
      const h = Math.min(step, left);
      this.step(h);
      left -= h;
    }
  }

  private step(dt: number) {
    this.t += dt;
    const h = this.hole;
    const before = this.balls.map((b) => ({ x: b.x, y: b.y }));
    for (const b of this.balls) {
      if (!b.placed || b.holed) continue;
      if (b.drownedAt !== null) {
        if (this.t - b.drownedAt > 0.8) this.respawn(b);
        continue;
      }
      let sp = Math.hypot(b.vx, b.vy);
      // Long after the shot (ice plus a speed pad, or balls knocking each other, can go on
      // for ever) the pads switch off and everything slows down hard, so every turn ends.
      const tired = Math.max(0, this.t - this.shotAt - LONG_ROLL_S);
      const boost = tired > 0 ? undefined : h.boosts?.find((r) => inRect(r, b.x, b.y));
      if (sp === 0 && !boost) {
        // A resting ball nudged onto the cup (or under a cup that just grew) drops in;
        // one nudged into the water sinks.
        this.cup(b);
        if (!b.holed) this.hazards(b);
        continue;
      }
      // Pads, wind, then rolling friction (sand slows a lot, ice hardly at all).
      if (boost) {
        b.vx += boost.dx * BOOST * dt;
        b.vy += boost.dy * BOOST * dt;
        if (this.t - this.lastBoostAt > 0.06) {
          this.lastBoostAt = this.t;
          this.events.push({ kind: 'boost', x: b.x, y: b.y });
        }
      }
      if (sp > STOP) {
        b.vx += this.wind.x * dt;
        b.vy += this.wind.y * dt;
      }
      const sand = h.sand?.some((r) => inRect(r, b.x, b.y));
      const grip = (this.chaos === 'ice' ? ICE : sand ? SAND : 1) * (1 + tired * 2);
      sp = Math.hypot(b.vx, b.vy);
      const slowed = Math.max(0, sp * Math.exp(-DRAG * grip * dt) - ROLL * grip * dt);
      if (sp > 0) {
        const k = Math.min(slowed, MAX_SPEED * 1.15) / sp;
        b.vx *= k;
        b.vy *= k;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      this.collideWalls(b);
      this.cup(b);
      if (b.holed) continue;
      this.hazards(b);
      if (Math.hypot(b.vx, b.vy) < STOP && !boost && !this.overCup(b)) {
        b.vx = 0;
        b.vy = 0;
      }
    }
    // Balls knock each other.
    const live = this.balls.filter((b) => b.placed && !b.holed && b.drownedAt === null);
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) this.clack(live[i]!, live[j]!);
    // Safety net: a ball squeezed through a wall goes back to where it was this step.
    for (const [i, b] of this.balls.entries()) {
      if (!b.placed || b.holed || this.onCourse(b.x, b.y)) continue;
      b.x = before[i]!.x;
      b.y = before[i]!.y;
      b.vx = -b.vx * WALL_E;
      b.vy = -b.vy * WALL_E;
    }
  }

  /** Inside the outline and not inside a block. */
  onCourse(x: number, y: number) {
    return inPoly(this.hole.shape, x, y) && !(this.hole.islands ?? []).some((p) => inPoly(p, x, y));
  }

  private collideWalls(b: Ball) {
    for (const s of this.segs) this.hitSeg(b, s, 0, 0, 0, 0);
    for (const mill of [this.windmill, this.spinner]) {
      if (!mill) continue;
      for (const a of [mill.angle, mill.angle + Math.PI / 2]) {
        const ux = Math.cos(a) * mill.len;
        const uy = Math.sin(a) * mill.len;
        this.hitSeg(
          b,
          { ax: mill.x - ux, ay: mill.y - uy, bx: mill.x + ux, by: mill.y + uy },
          mill.x,
          mill.y,
          mill.speed,
          1,
        );
      }
    }
    for (const bp of this.hole.bumpers ?? []) {
      const dx = b.x - bp.x;
      const dy = b.y - bp.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const min = bp.r + BALL_R;
      if (d >= min) continue;
      const nx = dx / d;
      const ny = dy / d;
      b.x = bp.x + nx * min;
      b.y = bp.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 2 * vn * nx;
        b.vy -= 2 * vn * ny;
        // Bumpers kick back a little harder.
        const sp = Math.hypot(b.vx, b.vy);
        const want = Math.min(MAX_SPEED, Math.max(60, sp * 1.1));
        b.vx *= want / sp;
        b.vy *= want / sp;
        this.events.push({ kind: 'bump', x: bp.x + nx * bp.r, y: bp.y + ny * bp.r, power: want });
      }
    }
  }

  /** Bounce off a wall segment; a spinning one (ω about cx, cy) adds its own motion. */
  private hitSeg(b: Ball, s: Seg, cx: number, cy: number, omega: number, spin: number) {
    const { d, px, py } = distToSeg(b.x, b.y, s);
    if (d >= BALL_R) return;
    let nx = (b.x - px) / (d || 1);
    let ny = (b.y - py) / (d || 1);
    if (d === 0) {
      nx = -(s.by - s.ay);
      ny = s.bx - s.ax;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
    }
    b.x = px + nx * BALL_R;
    b.y = py + ny * BALL_R;
    const wx = spin ? -omega * (py - cy) : 0;
    const wy = spin ? omega * (px - cx) : 0;
    const rvx = b.vx - wx;
    const rvy = b.vy - wy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      b.vx = rvx - (1 + WALL_E) * vn * nx + wx;
      b.vy = rvy - (1 + WALL_E) * vn * ny + wy;
      const last = this.lastWallAt.get(b.id) ?? -1;
      if (this.t - last > 0.08) {
        this.lastWallAt.set(b.id, this.t);
        this.events.push({ kind: 'wall', x: px, y: py, power: -vn });
      }
    } else if (spin) {
      // A blade sweeping into a resting ball pushes it along.
      b.vx = rvx + wx;
      b.vy = rvy + wy;
    }
  }

  private overCup(b: Ball) {
    return Math.hypot(b.x - this.hole.cup[0], b.y - this.hole.cup[1]) < this.cupR;
  }

  private cup(b: Ball) {
    const [cx, cy] = this.hole.cup;
    const dx = cx - b.x;
    const dy = cy - b.y;
    const d = Math.hypot(dx, dy);
    const R = this.cupR;
    if (d >= R) return;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < SINK_SPEED * (R / CUP_R) ** 0.5) {
      b.holed = true;
      b.holedAt = this.t;
      b.vx = 0;
      b.vy = 0;
      this.events.push({ kind: 'cup', id: b.id, x: cx, y: cy, strokes: b.strokes });
      return;
    }
    // Too fast: the lip tugs it towards the middle and it may still drop.
    b.vx += (dx / (d || 1)) * 500 * (1 / 240);
    b.vy += (dy / (d || 1)) * 500 * (1 / 240);
  }

  private hazards(b: Ball) {
    const h = this.hole;
    if (h.water?.some((r) => inRect(r, b.x, b.y))) {
      b.drownedAt = this.t;
      b.vx = 0;
      b.vy = 0;
      // Your own shot into the water costs a stroke; being knocked in by someone else does not.
      if (!b.knocked) b.strokes++;
      this.events.push({ kind: 'splash', id: b.id, x: b.x, y: b.y });
      return;
    }
    const portals = this.portals;
    if (portals && this.t >= b.warpReadyAt) {
      for (const [i, p] of portals.entries()) {
        if (Math.hypot(b.x - p[0], b.y - p[1]) > PORTAL_R) continue;
        const q = portals[1 - i]!;
        this.events.push({ kind: 'warp', id: b.id, x1: p[0], y1: p[1], x2: q[0], y2: q[1] });
        b.x = q[0];
        b.y = q[1];
        b.warpReadyAt = this.t + 0.6;
        break;
      }
    }
  }

  private respawn(b: Ball) {
    b.drownedAt = null;
    b.vx = 0;
    b.vy = 0;
    // Back where it came from, or the nearest dry free spot if somebody parked there.
    const [x, y] = this.nearestSpot(b.fromX, b.fromY, b);
    b.x = x;
    b.y = y;
    b.fromX = x;
    b.fromY = y;
    this.events.push({ kind: 'respawn', id: b.id, x: b.x, y: b.y });
  }

  private clack(a: Ball, b: Ball) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const min = BALL_R * 2;
    if (d >= min) return;
    const nx = dx / d;
    const ny = dy / d;
    const push = (min - d) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn >= 0) return;
    // A ball sitting still gets knocked: remember where it sat (for the water rule).
    for (const o of [a, b])
      if (o.vx === 0 && o.vy === 0) {
        o.fromX = o.x;
        o.fromY = o.y;
        o.knocked = true;
      }
    const j = -vn * 0.95;
    a.vx -= j * nx;
    a.vy -= j * ny;
    b.vx += j * nx;
    b.vy += j * ny;
    this.events.push({ kind: 'clack', x: a.x + nx * BALL_R, y: a.y + ny * BALL_R, power: -vn });
  }
}

function inPoly(pts: readonly Pt[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSeg(x: number, y: number, s: Seg) {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const l2 = ex * ex + ey * ey || 1;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * ex + (y - s.ay) * ey) / l2));
  const px = s.ax + ex * t;
  const py = s.ay + ey * t;
  return { d: Math.hypot(x - px, y - py), px, py };
}

/** Golf names for a hole score. */
export function scoreName(
  strokes: number,
  par: number,
): 'ace' | 'eagle' | 'birdie' | 'par' | 'bogey' | 'over' {
  if (strokes === 1) return 'ace';
  const d = strokes - par;
  return d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : 'over';
}
