import type { SeededRng } from '@/core/services';

/**
 * Air hockey rink physics (pure apart from the seeded rng, unit-tested).
 *
 * Side 0 defends the bottom goal, side 1 the top one. Each paddle chases a target point
 * (a finger, or the computer's plan) with a capped speed and stays in its own half; the
 * puck glides with a little friction, bounces off the boards and paddles, and a goal is
 * scored when it crosses an end line inside the goal mouth. After a goal the puck is
 * served from the half of the side that conceded.
 */
export const RINK = { W: 100, H: 160 } as const;
export const GOAL_W = 38;
export const PUCK_R = 4.2;
export const PADDLE_R = 7.5;
const PUCK_MAX = 150;
const PADDLE_MAX = 280;
const FRICTION = 0.55;
const WALL_BOUNCE = 0.85;
/** How much of the puck's own speed survives a paddle hit: the rest comes from the swipe. */
const PADDLE_BOUNCE = 0.45;
export const SERVE_S = 1.2;
export const FAST = 105;

export type Side = 0 | 1;

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export type RinkEvent =
  | { kind: 'hit'; side: Side; x: number; y: number; power: number }
  | { kind: 'wall'; x: number; y: number; power: number }
  | { kind: 'goal'; scorer: Side; x: number }
  | { kind: 'serve'; side: Side }
  | { kind: 'bump'; x: number; y: number; power: number }
  | { kind: 'chaos'; chaos: ChaosKind }
  | { kind: 'chaosEnd'; chaos: ChaosKind }
  | { kind: 'unstick'; x: number; y: number };

/** Troublemakers that take over the rink for a few seconds. */
export type ChaosKind = 'bumpers' | 'wind' | 'giant' | 'turbo' | 'ghost';
export const CHAOS_KINDS: readonly ChaosKind[] = ['bumpers', 'wind', 'giant', 'turbo', 'ghost'];
export const CHAOS_S = 7;
export const BUMPER_R = 5;
export const GIANT_R = 7;

export interface Bumper {
  x: number;
  y: number;
  /** When it last got hit (for the flash). */
  hitAt: number;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

const CPU: Record<Difficulty, { speed: number; react: number; aim: number }> = {
  easy: { speed: 100, react: 0.28, aim: 0.5 },
  normal: { speed: 135, react: 0.16, aim: 0.75 },
  hard: { speed: 175, react: 0.08, aim: 0.95 },
};

export class Rink {
  puck: Body = { x: RINK.W / 2, y: RINK.H / 2, vx: 0, vy: 0 };
  readonly paddles: [Body, Body] = [
    { x: RINK.W / 2, y: RINK.H * 0.85, vx: 0, vy: 0 },
    { x: RINK.W / 2, y: RINK.H * 0.15, vx: 0, vy: 0 },
  ];
  /** Where each paddle is heading (finger or computer). */
  readonly targets: [{ x: number; y: number }, { x: number; y: number }] = [
    { x: RINK.W / 2, y: RINK.H * 0.85 },
    { x: RINK.W / 2, y: RINK.H * 0.15 },
  ];
  score: [number, number] = [0, 0];
  t = 0;
  /** The puck is held still until then (serve countdown). */
  serveAt = SERVE_S;
  private hitReadyAt: [number, number] = [0, 0];
  private cpuThink = 0;
  /** How long the puck has sat nearly still. */
  private idle = 0;
  private cpuPlan = { x: RINK.W / 2, y: RINK.H * 0.15 };
  private events: RinkEvent[] = [];
  /** The troublemaker running now, and when it ends. */
  chaos: { kind: ChaosKind; until: number; startedAt: number } | null = null;
  bumpers: Bumper[] = [];
  /** Sideways push on the puck while the wind blows. */
  wind = 0;
  private nextChaosAt = 9;
  private lastChaos: ChaosKind | null = null;
  /** Where the puck has been loitering, and since when (the stuck watchdog). */
  private anchor = { x: 0, y: 0, since: 0 };
  /** The computer backs off after striking, so it never pins the puck. */
  private cpuRestUntil = 0;
  /** While resting, fall back to the goal instead of just stepping back. */
  private cpuGuard = false;
  /** After a flick the puck slips through paddles for a moment, so nobody can pin it again. */
  slipUntil = 0;

  constructor(
    private readonly rng: SeededRng,
    /** Which side the computer plays, if any. */
    readonly cpu: Side | null = null,
    readonly difficulty: Difficulty = 'normal',
    /** The troublemakers picked for this match (the "ตัวป่วน" modifiers); empty = none. */
    readonly chaosKinds: readonly ChaosKind[] = [],
  ) {
    this.puck.y = RINK.H * (rng.chance(0.5) ? 0.6 : 0.4);
    this.events.push({ kind: 'serve', side: this.puck.y > RINK.H / 2 ? 0 : 1 });
  }

  drain(): RinkEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Point a side's paddle at an arena point (clamped to its half). */
  aim(side: Side, x: number, y: number) {
    const half = this.half(side);
    this.targets[side] = {
      x: clamp(x, PADDLE_R, RINK.W - PADDLE_R),
      y: clamp(y, half.min, half.max),
    };
  }

  private half(side: Side) {
    return side === 0
      ? { min: RINK.H / 2 + PADDLE_R, max: RINK.H - PADDLE_R }
      : { min: PADDLE_R, max: RINK.H / 2 - PADDLE_R };
  }

  get puckR() {
    return this.chaos?.kind === 'giant' ? GIANT_R : PUCK_R;
  }

  get serving() {
    return this.t < this.serveAt;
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
    if (this.chaosKinds.length) this.runChaos();
    if (this.cpu !== null) this.thinkCpu(this.cpu, dt);
    for (const side of [0, 1] as const) this.movePaddle(side, dt);
    if (this.serving) {
      this.anchor = { x: this.puck.x, y: this.puck.y, since: this.t };
      return;
    }
    const p = this.puck;
    const R = this.puckR;
    const turbo = this.chaos?.kind === 'turbo';
    // Friction (none in turbo), the wind, then the speed limits.
    const k = Math.exp(-(turbo ? 0 : FRICTION) * dt);
    p.vx = p.vx * k + this.wind * dt;
    p.vy *= k;
    let sp = Math.hypot(p.vx, p.vy);
    const max = turbo ? PUCK_MAX * 1.25 : PUCK_MAX;
    if (sp > max) {
      p.vx *= max / sp;
      p.vy *= max / sp;
    }
    if (turbo && sp > 0.01 && sp < 70) {
      p.vx *= 70 / sp;
      p.vy *= 70 / sp;
      sp = 70;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // A puck left sitting still gets a nudge, so a game can never stall.
    this.idle = sp < 4 ? this.idle + dt : 0;
    if (this.idle > 5) {
      this.idle = 0;
      const a = this.rng.range(0, Math.PI * 2);
      p.vx = Math.cos(a) * 45;
      p.vy = Math.sin(a) * 45;
    }
    this.walls();
    if (this.puck !== p) return; // a goal was scored
    for (const b of this.bumpers) this.bump(b);
    if (this.t >= this.slipUntil) for (const side of [0, 1] as const) this.collide(side);
    // A paddle can shove the puck into the boards: keep it on the ice.
    if (p.x < R || p.x > RINK.W - R) {
      p.x = clamp(p.x, R, RINK.W - R);
      p.vx = -p.vx * WALL_BOUNCE;
    }
    if (Math.abs(p.x - RINK.W / 2) >= GOAL_W / 2 && (p.y < R || p.y > RINK.H - R)) {
      p.y = clamp(p.y, R, RINK.H - R);
      p.vy = -p.vy * WALL_BOUNCE;
    }
    // Watchdog: a puck stuck in one spot (pinned in a corner, jammed against a paddle)
    // gets flicked back out towards the middle.
    if (Math.hypot(p.x - this.anchor.x, p.y - this.anchor.y) > 10)
      this.anchor = { x: p.x, y: p.y, since: this.t };
    else if (this.t - this.anchor.since > (inPocket(p) ? 1.2 : 2.5)) {
      const dx = RINK.W / 2 - p.x + this.rng.range(-8, 8);
      const dy = RINK.H / 2 - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * 75;
      p.vy = (dy / d) * 75;
      this.events.push({ kind: 'unstick', x: p.x, y: p.y });
      // The computer stands back so the flick gets out.
      this.cpuRestUntil = this.t + 0.6;
      this.slipUntil = this.t + 0.4;
      this.cpuGuard = true;
      this.anchor = { x: p.x, y: p.y, since: this.t };
    }
  }

  /** Start and stop the troublemakers. */
  private runChaos() {
    if (this.chaos && this.t >= this.chaos.until) {
      this.events.push({ kind: 'chaosEnd', chaos: this.chaos.kind });
      this.chaos = null;
      this.bumpers = [];
      this.wind = 0;
      this.nextChaosAt = this.t + this.rng.range(5, 9);
    }
    if (this.chaos || this.t < this.nextChaosAt) return;
    const others = this.chaosKinds.filter((c) => c !== this.lastChaos);
    const pool = others.length ? others : this.chaosKinds;
    const kind = pool[Math.floor(this.rng.range(0, pool.length))] ?? pool[0]!;
    this.lastChaos = kind;
    this.chaos = { kind, until: this.t + CHAOS_S, startedAt: this.t };
    if (kind === 'wind') this.wind = (this.rng.chance(0.5) ? 1 : -1) * 70;
    if (kind === 'bumpers') this.bumpers = this.placeBumpers();
    this.events.push({ kind: 'chaos', chaos: kind });
  }

  /** Three bumpers in the middle of the rink, clear of the puck, the paddles and each other. */
  private placeBumpers(): Bumper[] {
    const out: Bumper[] = [];
    const clear = (x: number, y: number) =>
      Math.hypot(x - this.puck.x, y - this.puck.y) > 16 &&
      this.paddles.every((pd) => Math.hypot(x - pd.x, y - pd.y) > 18) &&
      out.every((b) => Math.hypot(x - b.x, y - b.y) > 22);
    for (let tries = 0; out.length < 3 && tries < 200; tries++) {
      const x = this.rng.range(18, RINK.W - 18);
      const y = this.rng.range(RINK.H * 0.3, RINK.H * 0.7);
      if (clear(x, y)) out.push({ x, y, hitAt: -9 });
    }
    return out;
  }

  /** The puck bounces off a bumper and comes off faster. */
  private bump(b: Bumper) {
    const p = this.puck;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const min = this.puckR + BUMPER_R;
    if (d >= min) return;
    const nx = dx / d;
    const ny = dy / d;
    p.x = b.x + nx * min;
    p.y = b.y + ny * min;
    const vn = p.vx * nx + p.vy * ny;
    if (vn < 0) {
      p.vx -= 2 * vn * nx;
      p.vy -= 2 * vn * ny;
    }
    const sp = Math.min(PUCK_MAX, Math.max(75, Math.hypot(p.vx, p.vy) * 1.1));
    const cur = Math.hypot(p.vx, p.vy) || 1;
    const vx = (p.vx / cur) * sp;
    const vy = (p.vy / cur) * sp;
    p.vx = vn < 0 ? vx : nx * sp;
    p.vy = vn < 0 ? vy : ny * sp;
    if (this.t - b.hitAt > 0.1)
      this.events.push({ kind: 'bump', x: b.x + nx * BUMPER_R, y: b.y + ny * BUMPER_R, power: sp });
    b.hitAt = this.t;
  }

  private movePaddle(side: Side, dt: number) {
    const pd = this.paddles[side];
    const tg = this.targets[side];
    const max = this.cpu === side ? CPU[this.difficulty].speed : PADDLE_MAX;
    let vx = (tg.x - pd.x) / dt;
    let vy = (tg.y - pd.y) / dt;
    const sp = Math.hypot(vx, vy);
    if (sp > max) {
      vx *= max / sp;
      vy *= max / sp;
    }
    pd.vx = vx;
    pd.vy = vy;
    pd.x += vx * dt;
    pd.y += vy * dt;
  }

  private walls() {
    const p = this.puck;
    const PUCK_R = this.puckR;
    const inMouth = Math.abs(p.x - RINK.W / 2) < GOAL_W / 2;
    if (p.x < PUCK_R || p.x > RINK.W - PUCK_R) {
      this.events.push({ kind: 'wall', x: p.x, y: p.y, power: Math.abs(p.vx) });
      p.x = clamp(p.x, PUCK_R, RINK.W - PUCK_R);
      p.vx = -p.vx * WALL_BOUNCE;
    }
    if (inMouth) {
      if (p.y < -PUCK_R) return this.goal(0);
      if (p.y > RINK.H + PUCK_R) return this.goal(1);
      return;
    }
    if (p.y < PUCK_R || p.y > RINK.H - PUCK_R) {
      this.events.push({ kind: 'wall', x: p.x, y: p.y, power: Math.abs(p.vy) });
      p.y = clamp(p.y, PUCK_R, RINK.H - PUCK_R);
      p.vy = -p.vy * WALL_BOUNCE;
    }
  }

  private goal(scorer: Side) {
    this.score[scorer]++;
    this.events.push({ kind: 'goal', scorer, x: this.puck.x });
    // Serve from the half of the side that conceded.
    const conceded = scorer === 0 ? 1 : 0;
    this.puck = {
      x: RINK.W / 2 + this.rng.range(-10, 10),
      y: conceded === 0 ? RINK.H * 0.62 : RINK.H * 0.38,
      vx: 0,
      vy: 0,
    };
    this.serveAt = this.t + SERVE_S;
    this.events.push({ kind: 'serve', side: conceded });
  }

  private collide(side: Side) {
    const p = this.puck;
    const pd = this.paddles[side];
    const dx = p.x - pd.x;
    const dy = p.y - pd.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const R = this.puckR;
    const min = R + PADDLE_R;
    if (d >= min) return;
    const nx = dx / d;
    const ny = dy / d;
    p.x = pd.x + nx * min;
    p.y = pd.y + ny * min;
    // Squeezed against the boards: the puck stays on the ice and the paddle gives way
    // (otherwise a paddle could pin the puck in a corner for ever).
    const inMouth = Math.abs(p.x - RINK.W / 2) < GOAL_W / 2;
    const cx = clamp(p.x, R, RINK.W - R);
    const cy = inMouth ? p.y : clamp(p.y, R, RINK.H - R);
    if (cx !== p.x || cy !== p.y) {
      p.x = cx;
      p.y = cy;
      pd.x = p.x - nx * min;
      pd.y = p.y - ny * min;
    }
    // Bounce in the paddle's frame, then add the paddle's own motion.
    const rvx = p.vx - pd.vx;
    const rvy = p.vy - pd.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      // A soft bounce plus the paddle's own motion: a slow push rolls it, a fast swipe smashes it.
      p.vx = rvx - (1 + PADDLE_BOUNCE) * vn * nx + pd.vx;
      p.vy = rvy - (1 + PADDLE_BOUNCE) * vn * ny + pd.vy;
    }
    if (this.t >= this.hitReadyAt[side]) {
      this.hitReadyAt[side] = this.t + 0.12;
      this.events.push({
        kind: 'hit',
        side,
        x: p.x - nx * R,
        y: p.y - ny * R,
        power: Math.hypot(p.vx, p.vy),
      });
      if (side === this.cpu) {
        this.cpuRestUntil = this.t + 0.15;
        this.cpuGuard = false;
      }
    }
  }

  /** The computer: defend the goal, and strike when the puck is on its side. */
  private thinkCpu(side: Side, dt: number) {
    const c = CPU[this.difficulty];
    this.cpuThink -= dt;
    if (this.cpuThink <= 0) {
      this.cpuThink = c.react;
      const p = this.puck;
      const home = side === 1 ? RINK.H * 0.12 : RINK.H * 0.88;
      const mine = side === 1 ? p.y < RINK.H / 2 : p.y > RINK.H / 2;
      const coming = side === 1 ? p.vy < 0 : p.vy > 0;
      // A puck tucked into a corner is no threat: guard rather than pin it there.
      if (mine && !this.serving && !inPocket(p)) this.cpuPlan = this.strikePlan(side, c.aim);
      else if (this.serving && mine) {
        this.cpuPlan = { x: this.puck.x, y: this.puck.y + (side === 1 ? -14 : 14) };
      } else if (mine && !this.serving) {
        this.cpuPlan = { x: RINK.W / 2 + (p.x - RINK.W / 2) * 0.35, y: home };
      } else {
        // Guard the goal, leaning towards the puck.
        const lean = coming ? 0.75 : 0.4;
        this.cpuPlan = { x: RINK.W / 2 + (p.x - RINK.W / 2) * lean, y: home };
      }
    }
    // Just struck: back off towards home for a moment instead of leaning on the puck.
    if (this.t < this.cpuRestUntil) {
      const pd = this.paddles[side];
      if (this.cpuGuard) return this.aim(side, RINK.W / 2, side === 1 ? RINK.H * 0.12 : RINK.H * 0.88);
      return this.aim(side, pd.x + (this.puck.x - pd.x) * 0.3, pd.y + (side === 1 ? -12 : 12));
    }
    this.aim(side, this.cpuPlan.x, this.cpuPlan.y);
  }

  /**
   * Line up behind the puck (on the goal side) and drive it at the far goal. With no room
   * behind it (jammed against its own end), sweep it sideways towards the middle instead;
   * and if the paddle is on the wrong side of the puck, go round it rather than through it.
   */
  private strikePlan(side: Side, aim: number) {
    const p = this.puck;
    const pd = this.paddles[side];
    const fwd = side === 1 ? 1 : -1;
    const R = this.puckR;
    const stand = R + PADDLE_R + 2.5;
    const roomBehind = side === 1 ? p.y : RINK.H - p.y;
    let dx: number;
    let dy: number;
    if (roomBehind < R + PADDLE_R * 2) {
      dx = p.x < RINK.W / 2 ? 1 : -1;
      dy = fwd * 0.6;
    } else {
      // Aim for the side of the goal the other paddle is not covering.
      const keeper = this.paddles[side === 1 ? 0 : 1];
      const open = keeper.x < RINK.W / 2 ? 1 : -1;
      const aimX = RINK.W / 2 + open * GOAL_W * 0.3 * aim + this.rng.range(-GOAL_W, GOAL_W) * (1 - aim) * 0.8;
      dx = aimX - p.x;
      dy = (side === 1 ? RINK.H : 0) - p.y;
    }
    const dd = Math.hypot(dx, dy) || 1;
    dx /= dd;
    dy /= dd;
    const behind = { x: p.x - dx * stand, y: p.y - dy * stand };
    const ahead = (pd.x - p.x) * dx + (pd.y - p.y) * dy;
    if (ahead > -R) {
      // Wrong side: step round the puck on whichever flank the paddle is already on.
      let s = (pd.x - p.x) * -dy + (pd.y - p.y) * dx >= 0 ? 1 : -1;
      const flank = (k: number) => ({
        x: p.x - dy * k * (stand + 3) - dx * 3,
        y: p.y + dx * k * (stand + 3) - dy * 3,
      });
      let f = flank(s);
      if (f.x < PADDLE_R || f.x > RINK.W - PADDLE_R) f = flank((s = -s));
      return f;
    }
    if (Math.hypot(pd.x - behind.x, pd.y - behind.y) < 5) return { x: p.x + dx * 14, y: p.y + dy * 14 };
    return behind;
  }
}

/** Tucked into one of the four corners. */
function inPocket(p: { x: number; y: number }) {
  return (p.x < 20 || p.x > RINK.W - 20) && (p.y < 20 || p.y > RINK.H - 20);
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}
