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
const PUCK_MAX = 230;
const PADDLE_MAX = 280;
const FRICTION = 0.35;
const WALL_BOUNCE = 0.9;
export const SERVE_S = 1.2;
export const FAST = 150;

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
  | { kind: 'serve'; side: Side };

export type Difficulty = 'easy' | 'normal' | 'hard';

const CPU: Record<Difficulty, { speed: number; react: number; aim: number }> = {
  easy: { speed: 120, react: 0.28, aim: 0.5 },
  normal: { speed: 175, react: 0.16, aim: 0.75 },
  hard: { speed: 240, react: 0.08, aim: 0.95 },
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

  constructor(
    private readonly rng: SeededRng,
    /** Which side the computer plays, if any. */
    readonly cpu: Side | null = null,
    readonly difficulty: Difficulty = 'normal',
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
    if (this.cpu !== null) this.thinkCpu(this.cpu, dt);
    for (const side of [0, 1] as const) this.movePaddle(side, dt);
    if (this.serving) return;
    const p = this.puck;
    // Friction, then the speed cap.
    const k = Math.exp(-FRICTION * dt);
    p.vx *= k;
    p.vy *= k;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PUCK_MAX) {
      p.vx *= PUCK_MAX / sp;
      p.vy *= PUCK_MAX / sp;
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
    for (const side of [0, 1] as const) this.collide(side);
    // A paddle can shove the puck into the boards: keep it on the ice.
    if (p.x < PUCK_R || p.x > RINK.W - PUCK_R) {
      p.x = clamp(p.x, PUCK_R, RINK.W - PUCK_R);
      p.vx = -p.vx * WALL_BOUNCE;
    }
    if (Math.abs(p.x - RINK.W / 2) >= GOAL_W / 2 && (p.y < PUCK_R || p.y > RINK.H - PUCK_R)) {
      p.y = clamp(p.y, PUCK_R, RINK.H - PUCK_R);
      p.vy = -p.vy * WALL_BOUNCE;
    }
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
    const min = PUCK_R + PADDLE_R;
    if (d >= min) return;
    const nx = dx / d;
    const ny = dy / d;
    p.x = pd.x + nx * min;
    p.y = pd.y + ny * min;
    // Bounce in the paddle's frame, then add the paddle's own motion.
    const rvx = p.vx - pd.vx;
    const rvy = p.vy - pd.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      p.vx = rvx - 2 * vn * nx + pd.vx;
      p.vy = rvy - 2 * vn * ny + pd.vy;
    }
    if (this.t >= this.hitReadyAt[side]) {
      this.hitReadyAt[side] = this.t + 0.12;
      this.events.push({
        kind: 'hit',
        side,
        x: p.x - nx * PUCK_R,
        y: p.y - ny * PUCK_R,
        power: Math.hypot(p.vx, p.vy),
      });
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
      if (mine && !this.serving) {
        // Get behind the puck (on the goal side) and push through it towards the far goal.
        const goalY = side === 1 ? RINK.H : 0;
        const aimX = RINK.W / 2 + this.rng.range(-GOAL_W, GOAL_W) * (1 - c.aim) * 0.8;
        const dx = aimX - p.x;
        const dy = goalY - p.y;
        const dd = Math.hypot(dx, dy) || 1;
        this.cpuPlan = { x: p.x - (dx / dd) * 4 + p.vx * 0.05, y: p.y - (dy / dd) * 4 + p.vy * 0.05 };
        // Once lined up, drive through.
        const pd = this.paddles[side];
        if (Math.hypot(pd.x - this.cpuPlan.x, pd.y - this.cpuPlan.y) < 6)
          this.cpuPlan = { x: p.x + (dx / dd) * 12, y: p.y + (dy / dd) * 12 };
      } else if (this.serving && mine) {
        this.cpuPlan = { x: this.puck.x, y: this.puck.y + (side === 1 ? -14 : 14) };
      } else {
        // Guard the goal, leaning towards the puck.
        const lean = coming ? 0.75 : 0.4;
        this.cpuPlan = { x: RINK.W / 2 + (p.x - RINK.W / 2) * lean, y: home };
      }
    }
    this.aim(side, this.cpuPlan.x, this.cpuPlan.y);
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}
