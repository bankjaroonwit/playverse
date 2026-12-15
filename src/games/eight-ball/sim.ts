/**
 * Pool table physics (pure, deterministic, unit-tested). The playing surface is
 * W × H units, portrait, with the rack at the top and the cue ball breaking from the
 * bottom. Balls roll with friction, bounce off each other and the cushions, and drop
 * into one of six pockets. Ball 0 is the cue ball, 8 the eight ball, 1–7 solids and
 * 9–15 stripes.
 */
export const TABLE = { W: 100, H: 200 } as const;
export const BALL_R = 2.7;
export const MAX_SPEED = 270;
const ROLL = 16;
const DRAG = 0.32;
const BALL_E = 0.95;
const STEP = 1 / 480;
/** Below this a ball stops. */
const STOP = 1.2;

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rolled distance along x and y (for drawing the spinning number). */
  rx: number;
  ry: number;
  /** Pocketed (in which pocket, and when). */
  potted: boolean;
  pocket: number;
  pottedAt: number;
}

export interface Pocket {
  x: number;
  y: number;
  r: number;
}

export interface Bumper {
  x: number;
  y: number;
  r: number;
}

export type TableEvent =
  | { kind: 'shot'; x: number; y: number; power: number; angle: number }
  | { kind: 'hit'; a: number; b: number; x: number; y: number; power: number }
  | { kind: 'rail'; id: number; x: number; y: number; power: number }
  | { kind: 'bump'; id: number; x: number; y: number; power: number }
  | { kind: 'pot'; id: number; pocket: number; x: number; y: number };

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface TableOptions {
  /** Pockets this much wider (1 = normal). */
  pocketScale?: number;
  /** Cushion bounciness (normally 0.78). */
  cushion?: number;
  /** Round bumpers on the table. */
  bumpers?: readonly Bumper[];
}

const CORNER_GAP = 7.2;
const SIDE_GAP = 5.4;

/** Where the six pockets sit (just outside the cloth). */
function pocketsFor(scale: number): Pocket[] {
  const { W, H } = TABLE;
  const c = 5.6 * scale;
  const s = 4.9 * scale;
  return [
    { x: -1.3, y: -1.3, r: c },
    { x: W + 1.3, y: -1.3, r: c },
    { x: -2.4, y: H / 2, r: s },
    { x: W + 2.4, y: H / 2, r: s },
    { x: -1.3, y: H + 1.3, r: c },
    { x: W + 1.3, y: H + 1.3, r: c },
  ];
}

/** The cushions: rails with gaps at the pockets, plus short jaws angling into them. */
function cushionsFor(scale: number): Seg[] {
  const { W, H } = TABLE;
  const g = CORNER_GAP * Math.min(1.3, scale);
  const sg = SIDE_GAP * Math.min(1.3, scale);
  const segs: Seg[] = [
    { ax: g, ay: 0, bx: W - g, by: 0 },
    { ax: g, ay: H, bx: W - g, by: H },
    { ax: 0, ay: g, bx: 0, by: H / 2 - sg },
    { ax: 0, ay: H / 2 + sg, bx: 0, by: H - g },
    { ax: W, ay: g, bx: W, by: H / 2 - sg },
    { ax: W, ay: H / 2 + sg, bx: W, by: H - g },
  ];
  // Jaws: from each rail end, a little way out towards the pocket.
  const jaw = (x: number, y: number, dx: number, dy: number) =>
    segs.push({ ax: x, ay: y, bx: x + dx, by: y + dy });
  jaw(g, 0, -2.2, -2.4);
  jaw(W - g, 0, 2.2, -2.4);
  jaw(g, H, -2.2, 2.4);
  jaw(W - g, H, 2.2, 2.4);
  jaw(0, g, -2.4, -2.2);
  jaw(W, g, 2.4, -2.2);
  jaw(0, H - g, -2.4, 2.2);
  jaw(W, H - g, 2.4, 2.2);
  jaw(0, H / 2 - sg, -2.4, 1.4);
  jaw(0, H / 2 + sg, -2.4, -1.4);
  jaw(W, H / 2 - sg, 2.4, 1.4);
  jaw(W, H / 2 + sg, 2.4, -1.4);
  return segs;
}

/** Where the rack's apex ball sits, and where the cue ball starts. */
export const FOOT_SPOT = { x: TABLE.W / 2, y: TABLE.H * 0.27 } as const;
export const HEAD_SPOT = { x: TABLE.W / 2, y: TABLE.H * 0.78 } as const;
/** Behind this line the cue ball goes for the break. */
export const HEAD_LINE = TABLE.H * 0.75;

export const isSolid = (id: number) => id >= 1 && id <= 7;
export const isStripe = (id: number) => id >= 9 && id <= 15;

export class Table {
  readonly balls: Ball[];
  readonly pockets: Pocket[];
  readonly segs: Seg[];
  readonly bumpers: readonly Bumper[];
  readonly cushion: number;
  t = 0;
  private events: TableEvent[] = [];
  private lastRail = new Map<number, number>();
  private lastHit = new Map<string, number>();
  /** Break: armed by the shot, set off by the cue ball's first contact. */
  private breakArmed = false;
  private breakAt: { t: number; power: number } | null = null;

  constructor(order: readonly number[], opts: TableOptions = {}) {
    const scale = opts.pocketScale ?? 1;
    this.pockets = pocketsFor(scale);
    this.segs = cushionsFor(scale);
    this.bumpers = opts.bumpers ?? [];
    this.cushion = opts.cushion ?? 0.78;
    this.balls = rack(order);
  }

  /** A copy for trying shots out (the computer thinks with these). */
  clone(): Table {
    const c = Object.create(Table.prototype) as Table;
    Object.assign(c, this, {
      balls: this.balls.map((b) => ({ ...b })),
      events: [],
      lastRail: new Map(),
      lastHit: new Map(),
    });
    return c;
  }

  drain(): TableEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  ball(id: number) {
    return this.balls.find((b) => b.id === id)!;
  }

  get cue() {
    return this.ball(0);
  }

  get moving() {
    return this.balls.some((b) => !b.potted && (b.vx !== 0 || b.vy !== 0));
  }

  /** Hit the cue ball: angle in radians, power 0..1. A break scatters the rack. */
  shoot(angle: number, power: number, isBreak = false) {
    const c = this.cue;
    this.breakArmed = isBreak;
    this.breakAt = null;
    const p = Math.max(0.03, Math.min(1, power));
    c.vx = Math.cos(angle) * p * MAX_SPEED;
    c.vy = Math.sin(angle) * p * MAX_SPEED;
    this.events.push({ kind: 'shot', x: c.x, y: c.y, power: p, angle });
  }

  /** Can the cue ball be put down here (ball in hand)? */
  canPlace(x: number, y: number, behindLine = false) {
    const r = BALL_R;
    if (x < r || x > TABLE.W - r || y < r || y > TABLE.H - r) return false;
    if (behindLine && y < HEAD_LINE) return false;
    if (this.bumpers.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + r + 0.5)) return false;
    return this.balls.every((b) => b.id === 0 || b.potted || Math.hypot(b.x - x, b.y - y) > r * 2 + 0.3);
  }

  /** Put the cue ball (back) on the table at the nearest free spot to (x, y). */
  placeCue(x: number, y: number, behindLine = false) {
    const c = this.cue;
    for (let rad = 0; rad < 60; rad += 1.5) {
      const n = rad === 0 ? 1 : Math.ceil((rad * Math.PI * 2) / 2);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (this.canPlace(px, py, behindLine)) {
          Object.assign(c, { x: px, y: py, vx: 0, vy: 0, potted: false });
          return;
        }
      }
    }
  }

  /** Put the eight ball back on the foot spot (or the nearest free place). */
  respot(id: number) {
    const b = this.ball(id);
    for (let dy = 0; dy < 80; dy += 1) {
      const y = FOOT_SPOT.y - dy;
      if (
        this.balls.every(
          (o) => o === b || o.potted || Math.hypot(o.x - FOOT_SPOT.x, o.y - y) > BALL_R * 2 + 0.3,
        )
      ) {
        Object.assign(b, { x: FOOT_SPOT.x, y, vx: 0, vy: 0, potted: false });
        return;
      }
    }
  }

  update(dt: number) {
    let left = Math.min(0.05, dt);
    while (left > 1e-7) {
      const h = Math.min(STEP, left);
      this.step(h);
      left -= h;
    }
  }

  /** Run until everything stops (for tests and the computer's planning). */
  settle(maxS = 30) {
    for (let t = 0; t < maxS && this.moving; t += 1 / 60) this.update(1 / 60);
    if (this.moving) for (const b of this.balls) Object.assign(b, { vx: 0, vy: 0 });
  }

  private step(dt: number) {
    this.t += dt;
    if (this.breakAt && this.t >= this.breakAt.t) this.scatter(this.breakAt.power);
    const live = this.balls.filter((b) => !b.potted);
    for (const b of live) {
      const sp = Math.hypot(b.vx, b.vy);
      if (sp === 0) continue;
      const slowed = Math.max(0, sp * Math.exp(-DRAG * dt) - ROLL * dt);
      if (slowed < STOP) {
        b.vx = 0;
        b.vy = 0;
        continue;
      }
      b.vx *= slowed / sp;
      b.vy *= slowed / sp;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rx += b.vx * dt;
      b.ry += b.vy * dt;
    }
    // A few passes, so a hit travels right through a packed rack in one go.
    for (let pass = 0; pass < 4; pass++) {
      let any = false;
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length; j++) any = this.collide(live[i]!, live[j]!) || any;
      if (!any) break;
    }
    for (const b of live) {
      if (b.potted) continue;
      this.cushions(b);
      this.bump(b);
      this.pocket(b);
    }
  }

  /**
   * The break: a perfect lattice would pass the whole hit to one or two balls, but a real
   * rack is never perfect, so the pack bursts apart. Each rack ball gets a kick away from
   * the middle of the pack (the same every time for the same table).
   */
  private scatter(power: number) {
    this.breakAt = null;
    const rack = this.balls.filter((b) => !b.potted && b.id !== 0);
    const cx = rack.reduce((s, b) => s + b.x, 0) / rack.length;
    const cy = rack.reduce((s, b) => s + b.y, 0) / rack.length;
    let seed = Math.round(this.t * 1e6) % 233280;
    const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (const b of rack) {
      if (Math.hypot(b.x - cx, b.y - cy) > 30) continue;
      const a = Math.atan2(b.y - cy - 2, b.x - cx) + (rand() - 0.5) * 0.9;
      const kick = power * (0.18 + rand() * 0.3);
      b.vx += Math.cos(a) * kick;
      b.vy += Math.sin(a) * kick;
    }
  }

  /** Returns whether the two balls bounced off each other. */
  private collide(a: Ball, b: Ball): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R * 2;
    if (d >= min || d === 0) return false;
    const nx = dx / d;
    const ny = dy / d;
    const push = (min - d) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (vn <= 0) return false;
    const j = ((1 + BALL_E) / 2) * vn;
    a.vx -= j * nx;
    a.vy -= j * ny;
    b.vx += j * nx;
    b.vy += j * ny;
    if (this.breakArmed && (a.id === 0 || b.id === 0)) {
      this.breakArmed = false;
      this.breakAt = { t: this.t + 0.04, power: vn };
    }
    const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
    if (this.t - (this.lastHit.get(key) ?? -1) > 0.05) {
      this.lastHit.set(key, this.t);
      this.events.push({
        kind: 'hit',
        a: a.id,
        b: b.id,
        x: a.x + nx * BALL_R,
        y: a.y + ny * BALL_R,
        power: vn,
      });
    }
    return true;
  }

  private cushions(b: Ball) {
    for (const s of this.segs) {
      const { d, px, py } = distToSeg(b.x, b.y, s);
      if (d >= BALL_R) continue;
      let nx = (b.x - px) / (d || 1);
      let ny = (b.y - py) / (d || 1);
      if (d === 0) {
        nx = TABLE.W / 2 - b.x;
        ny = TABLE.H / 2 - b.y;
        const l = Math.hypot(nx, ny) || 1;
        nx /= l;
        ny /= l;
      }
      b.x = px + nx * BALL_R;
      b.y = py + ny * BALL_R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn >= 0) continue;
      b.vx -= (1 + this.cushion) * vn * nx;
      b.vy -= (1 + this.cushion) * vn * ny;
      if (this.t - (this.lastRail.get(b.id) ?? -1) > 0.08) {
        this.lastRail.set(b.id, this.t);
        this.events.push({ kind: 'rail', id: b.id, x: px, y: py, power: -vn });
      }
    }
  }

  private bump(b: Ball) {
    for (const bp of this.bumpers) {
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
      if (vn >= 0) continue;
      b.vx -= 2 * vn * nx;
      b.vy -= 2 * vn * ny;
      const sp = Math.hypot(b.vx, b.vy);
      const want = Math.min(MAX_SPEED, Math.max(80, sp * 1.15));
      b.vx *= want / sp;
      b.vy *= want / sp;
      this.events.push({ kind: 'bump', id: b.id, x: bp.x + nx * bp.r, y: bp.y + ny * bp.r, power: want });
    }
  }

  private pocket(b: Ball) {
    const { W, H } = TABLE;
    for (const [i, p] of this.pockets.entries()) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < p.r) return this.drop(b, i);
    }
    // Safety net: a ball that slips off the cloth anywhere goes into the nearest pocket.
    if (b.x < -BALL_R || b.x > W + BALL_R || b.y < -BALL_R || b.y > H + BALL_R) {
      let best = 0;
      let bd = Infinity;
      for (const [i, p] of this.pockets.entries()) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      this.drop(b, best);
    }
  }

  private drop(b: Ball, i: number) {
    const p = this.pockets[i]!;
    b.potted = true;
    b.pocket = i;
    b.pottedAt = this.t;
    this.events.push({ kind: 'pot', id: b.id, pocket: i, x: p.x, y: p.y });
    b.vx = 0;
    b.vy = 0;
  }
}

/**
 * A standard rack: the 8 in the middle of the third row, a solid and a stripe in the back
 * corners, the rest in the order given (a seeded shuffle of the other balls).
 */
function rack(order: readonly number[]): Ball[] {
  const others = order.filter((id) => id !== 8 && id !== 1 && id !== 9);
  // Rows from the apex (row 0) to the back (row 4).
  const layout: (number | 'x')[][] = [
    ['x'],
    ['x', 'x'],
    ['x', 8, 'x'],
    ['x', 'x', 'x', 'x'],
    [1, 'x', 'x', 'x', 9],
  ];
  const balls: Ball[] = [];
  const mk = (id: number, x: number, y: number): Ball => ({
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    rx: 0,
    ry: 0,
    potted: false,
    pocket: -1,
    pottedAt: 0,
  });
  const dy = BALL_R * 2 * 0.866 + 0.05;
  const dx = BALL_R * 2 + 0.05;
  let k = 0;
  layout.forEach((row, r) => {
    row.forEach((slot, i) => {
      const id = slot === 'x' ? others[k++]! : slot;
      balls.push(mk(id, FOOT_SPOT.x + (i - (row.length - 1) / 2) * dx, FOOT_SPOT.y - r * dy));
    });
  });
  balls.unshift(mk(0, HEAD_SPOT.x, HEAD_SPOT.y));
  return balls;
}

export function distToSeg(x: number, y: number, s: Seg) {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const l2 = ex * ex + ey * ey || 1;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * ex + (y - s.ay) * ey) / l2));
  const px = s.ax + ex * t;
  const py = s.ay + ey * t;
  return { d: Math.hypot(x - px, y - py), px, py };
}
