import type { SeededRng } from '@/core/services';
import { BALLS, type BallDef, type BallId } from './balls';

/**
 * Ball Clash battle simulation (pure apart from the seeded rng, unit-tested).
 *
 * Two balls bounce around a 100 × 150 arena. They keep a cruising speed, bounce off
 * walls and off each other with momentum (mass matters), and bumping deals damage.
 * Each ball's ability runs on its own clock. After SUDDEN_S seconds the arena heats
 * up and both balls lose HP every second, so every fight ends.
 *
 * Players can "cheer": a tap pushes their own ball towards the tap (with a cooldown).
 *
 * The sim reports what happened as events (hits, explosions, heals…) for the screen
 * to draw and play sounds; it never draws anything itself.
 */
export const ARENA = { W: 100, H: 150 } as const;
export const SUDDEN_S = 30;
const SUDDEN_DPS = 3;
const STEP = 1 / 120;
const BUMP_COOLDOWN = 0.25;
/** Every hit is scaled by this, which sets how long a fight lasts. */
const DMG_SCALE = 1.5;
export const CHEER_COOLDOWN = 1.2;
const CHEER_PUSH = 75;

export interface Fighter {
  side: 0 | 1;
  def: BallDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  /** Ability clock: seconds until the next use. */
  cd: number;
  heat: number;
  shell: number;
  healed: boolean;
  hideUntil: number;
  stored: number;
  dashUntil: number;
  stunUntil: number;
  chill: number;
  chillUntil: number;
  frozenUntil: number;
  slamUntil: number;
  cheerReadyAt: number;
  /** Damage dealt in total (for stats). */
  dealt: number;
}

export interface Hook {
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  until: number;
}

export type BattleEvent =
  | { kind: 'hit'; x: number; y: number; dmg: number; side: 0 | 1; big?: boolean }
  | { kind: 'bump'; x: number; y: number; power: number }
  | { kind: 'wall'; x: number; y: number; side: 0 | 1; power: number }
  | { kind: 'explode'; x: number; y: number; side: 0 | 1 }
  | { kind: 'heal'; x: number; y: number; amount: number; side: 0 | 1 }
  | { kind: 'shell-break'; x: number; y: number; side: 0 | 1 }
  | { kind: 'hide'; side: 0 | 1 }
  | { kind: 'shockwave'; x: number; y: number; side: 0 | 1; dmg: number }
  | { kind: 'dash'; side: 0 | 1 }
  | { kind: 'stun'; x: number; y: number; side: 0 | 1 }
  | { kind: 'freeze'; x: number; y: number; side: 0 | 1 }
  | { kind: 'math'; x: number; y: number; text: string; dmg: number }
  | { kind: 'cast'; side: 0 | 1 }
  | { kind: 'yank'; x: number; y: number; side: 0 | 1 }
  | { kind: 'cheer'; x: number; y: number; side: 0 | 1 }
  | { kind: 'crit'; x: number; y: number }
  | { kind: 'sudden' }
  | { kind: 'ko'; side: 0 | 1; x: number; y: number };

const ABILITY_CD: Partial<Record<BallId, number>> = { turtle: 5, rocket: 3, hook: 4 };

function makeFighter(id: BallId, side: 0 | 1, rng: SeededRng): Fighter {
  const def = BALLS[id];
  const a = side === 0 ? rng.range(-2.4, -0.7) : rng.range(0.7, 2.4);
  return {
    side,
    def,
    x: ARENA.W / 2 + rng.range(-20, 20),
    y: side === 0 ? ARENA.H * 0.75 : ARENA.H * 0.25,
    vx: Math.cos(a) * def.speed,
    vy: Math.sin(a) * def.speed,
    hp: def.hp,
    cd: (ABILITY_CD[id] ?? 0) * rng.range(0.6, 1),
    heat: 0,
    shell: id === 'coconut' ? 30 : 0,
    healed: false,
    hideUntil: 0,
    stored: 0,
    dashUntil: 0,
    stunUntil: 0,
    chill: 0,
    chillUntil: 0,
    frozenUntil: 0,
    slamUntil: 0,
    cheerReadyAt: 0,
    dealt: 0,
  };
}

export class Battle {
  readonly f: [Fighter, Fighter];
  hooks: Hook[] = [];
  t = 0;
  winner: 0 | 1 | null = null;
  private bumpReadyAt = 0;
  private acc = 0;
  private suddenAnnounced = false;
  private events: BattleEvent[] = [];

  constructor(
    a: BallId,
    b: BallId,
    private readonly rng: SeededRng,
  ) {
    this.f = [makeFighter(a, 0, rng), makeFighter(b, 1, rng)];
  }

  get over() {
    return this.winner !== null;
  }

  /** Events since the last call. */
  drain(): BattleEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Push your own ball towards an arena point (a cheer tap). Returns false while on cooldown. */
  cheer(side: 0 | 1, x: number, y: number): boolean {
    const me = this.f[side];
    if (this.over || this.t < me.cheerReadyAt || this.held(me)) return false;
    const dx = x - me.x;
    const dy = y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    me.vx += (dx / d) * CHEER_PUSH;
    me.vy += (dy / d) * CHEER_PUSH;
    me.cheerReadyAt = this.t + CHEER_COOLDOWN;
    this.events.push({ kind: 'cheer', x, y, side });
    return true;
  }

  /** Advance by `ms` of game time in fixed steps. */
  update(ms: number) {
    this.acc += Math.min(0.1, ms / 1000);
    while (this.acc >= STEP && !this.over) {
      this.acc -= STEP;
      this.step(STEP);
    }
  }

  private held(f: Fighter) {
    return this.t < f.frozenUntil || this.t < f.stunUntil || this.t < f.hideUntil;
  }

  private step(dt: number) {
    this.t += dt;
    const [a, b] = this.f;
    for (const me of this.f) this.ability(me, me === a ? b : a);
    for (const me of this.f) this.move(me, dt);
    this.moveHooks(dt);
    this.collide(a, b);
    if (this.t >= SUDDEN_S) {
      if (!this.suddenAnnounced) {
        this.suddenAnnounced = true;
        this.events.push({ kind: 'sudden' });
      }
      for (const me of this.f) me.hp -= SUDDEN_DPS * dt;
    }
    this.checkKo();
  }

  private ability(me: Fighter, foe: Fighter) {
    const id = me.def.id;
    // Turtle comes out of its shell: blast back what it blocked.
    if (id === 'turtle' && me.hideUntil > 0 && this.t >= me.hideUntil) {
      me.hideUntil = 0;
      const dx = foe.x - me.x;
      const dy = foe.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      const dmg = Math.min(30, Math.max(6, me.stored));
      if (d < 55) {
        this.damage(foe, dmg, me);
        foe.vx += (dx / d) * 110;
        foe.vy += (dy / d) * 110;
        this.events.push({ kind: 'shockwave', x: me.x, y: me.y, side: me.side, dmg });
      } else {
        me.vx = (dx / d) * me.def.speed * 2;
        me.vy = (dy / d) * me.def.speed * 2;
        this.events.push({ kind: 'shockwave', x: me.x, y: me.y, side: me.side, dmg: 0 });
      }
      me.stored = 0;
    }
    if (!(id in ABILITY_CD)) return;
    if (this.t < me.frozenUntil || this.t < me.stunUntil) return;
    if (me.hideUntil > 0) return;
    me.cd -= STEP;
    if (me.cd > 0) return;
    me.cd = ABILITY_CD[id]!;
    const dx = foe.x - me.x;
    const dy = foe.y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    if (id === 'turtle') {
      me.hideUntil = this.t + 2;
      me.stored = 0;
      this.events.push({ kind: 'hide', side: me.side });
    } else if (id === 'rocket') {
      me.dashUntil = this.t + 0.6;
      me.vx = (dx / d) * me.def.speed * 3;
      me.vy = (dy / d) * me.def.speed * 3;
      this.events.push({ kind: 'dash', side: me.side });
    } else if (id === 'hook') {
      this.hooks.push({
        owner: me.side,
        x: me.x,
        y: me.y,
        vx: (dx / d) * 150,
        vy: (dy / d) * 150,
        until: this.t + 1.1,
      });
      this.events.push({ kind: 'cast', side: me.side });
    }
  }

  private move(me: Fighter, dt: number) {
    if (this.held(me)) {
      me.vx *= Math.exp(-14 * dt);
      me.vy *= Math.exp(-14 * dt);
    } else if (this.t >= me.dashUntil) {
      // Ease back to cruising speed (slower while chilled).
      if (this.t > me.chillUntil) me.chill = 0;
      const target = me.def.speed * (1 - 0.2 * me.chill);
      const s = Math.hypot(me.vx, me.vy);
      if (s < 1) {
        const a = this.rng.range(0, Math.PI * 2);
        me.vx = Math.cos(a) * target;
        me.vy = Math.sin(a) * target;
      } else {
        const ns = s + (target - s) * Math.min(1, 1.6 * dt);
        me.vx *= ns / s;
        me.vy *= ns / s;
      }
    }
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    const r = me.def.radius;
    let hit = false;
    let power = 0;
    if (me.x < r || me.x > ARENA.W - r) {
      power = Math.abs(me.vx);
      me.x = Math.max(r, Math.min(ARENA.W - r, me.x));
      me.vx = -me.vx;
      hit = true;
    }
    if (me.y < r || me.y > ARENA.H - r) {
      power = Math.max(power, Math.abs(me.vy));
      me.y = Math.max(r, Math.min(ARENA.H - r, me.y));
      me.vy = -me.vy;
      hit = true;
    }
    if (!hit) return;
    this.events.push({ kind: 'wall', x: me.x, y: me.y, side: me.side, power });
    if (me.def.id === 'rocket' && this.t < me.dashUntil) {
      me.dashUntil = 0;
      me.stunUntil = this.t + 1;
      this.damage(me, 4, null);
      this.events.push({ kind: 'stun', x: me.x, y: me.y, side: me.side });
    }
    if (this.t < me.slamUntil && power > 70) {
      me.slamUntil = 0;
      this.damage(me, 12, this.f[me.side === 0 ? 1 : 0], true);
    }
  }

  private moveHooks(dt: number) {
    for (const h of this.hooks) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      const foe = this.f[h.owner === 0 ? 1 : 0];
      const owner = this.f[h.owner];
      if (Math.hypot(foe.x - h.x, foe.y - h.y) >= foe.def.radius + 2) continue;
      h.until = 0;
      if (this.t < foe.hideUntil) continue; // bounced off the turtle's shell
      this.damage(foe, 8, owner);
      // Yank: hard towards the hooker and on past it, towards the far wall.
      const dx = owner.x - foe.x;
      const dy = owner.y - foe.y;
      const d = Math.hypot(dx, dy) || 1;
      foe.vx = (dx / d) * 170;
      foe.vy = (dy / d) * 170;
      foe.dashUntil = 0;
      foe.slamUntil = this.t + 0.9;
      this.events.push({ kind: 'yank', x: foe.x, y: foe.y, side: foe.side });
    }
    this.hooks = this.hooks.filter(
      (h) => this.t < h.until && h.x > -5 && h.x < ARENA.W + 5 && h.y > -5 && h.y < ARENA.H + 5,
    );
  }

  private collide(a: Fighter, b: Fighter) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const minD = a.def.radius + b.def.radius;
    if (d >= minD) return;
    const nx = dx / d;
    const ny = dy / d;
    // Separate, weighted by mass.
    const ma = a.def.mass * (this.t < a.hideUntil ? 3 : 1);
    const mb = b.def.mass * (this.t < b.hideUntil ? 3 : 1);
    const overlap = minD - d;
    a.x -= nx * overlap * (mb / (ma + mb));
    a.y -= ny * overlap * (mb / (ma + mb));
    b.x += nx * overlap * (ma / (ma + mb));
    b.y += ny * overlap * (ma / (ma + mb));
    // Pushing apart must not push a ball through a wall.
    for (const f of [a, b]) {
      const r = f.def.radius;
      f.x = Math.max(r, Math.min(ARENA.W - r, f.x));
      f.y = Math.max(r, Math.min(ARENA.H - r, f.y));
    }
    // Elastic bounce.
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel > 0) {
      const j = (2 * rel) / (1 / ma + 1 / mb);
      a.vx -= (j / ma) * nx;
      a.vy -= (j / ma) * ny;
      b.vx += (j / mb) * nx;
      b.vy += (j / mb) * ny;
    }
    if (this.t < this.bumpReadyAt) return;
    this.bumpReadyAt = this.t + BUMP_COOLDOWN;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    this.events.push({ kind: 'bump', x: cx, y: cy, power: Math.abs(rel) });
    // Both sides hit at once; random order so neither side is favoured (e.g. ice freezing first).
    const [first, second] = this.rng.chance(0.5) ? [a, b] : [b, a];
    this.hit(first, second, cx, cy);
    this.hit(second, first, cx, cy);
  }

  /** One side of a bump: `me` hits `foe`. */
  private hit(me: Fighter, foe: Fighter, cx: number, cy: number) {
    if (this.t < me.hideUntil || this.t < me.frozenUntil) return;
    let dmg = me.def.contact;
    let pierce = false;
    switch (me.def.id) {
      case 'chili': {
        dmg += me.heat * 2;
        me.heat++;
        if (me.heat >= 5) {
          me.heat = 0;
          dmg += 15;
          pierce = true;
          const dx = foe.x - me.x;
          const dy = foe.y - me.y;
          const d = Math.hypot(dx, dy) || 1;
          foe.vx += (dx / d) * 120;
          foe.vy += (dy / d) * 120;
          this.events.push({ kind: 'explode', x: cx, y: cy, side: me.side });
        }
        break;
      }
      case 'rocket':
        if (this.t < me.dashUntil) {
          me.dashUntil = 0;
          dmg = 22;
        }
        break;
      case 'math': {
        const op = this.rng.pick(['+', '−', '×'] as const);
        let x = this.rng.int(1, 9);
        let y = this.rng.int(1, 9);
        if (op === '−' && y > x) [x, y] = [y, x];
        const r = op === '+' ? x + y : op === '−' ? x - y : x * y;
        dmg = Math.round((r > 20 ? r % 10 : r) * 1.8);
        this.events.push({ kind: 'math', x: me.x, y: me.y - 14, text: `${x}${op}${y}=${r}`, dmg });
        break;
      }
      case 'ice':
        if (this.t < foe.frozenUntil) dmg *= 2;
        foe.chill = Math.min(2, foe.chill + 1);
        foe.chillUntil = this.t + 3;
        if (foe.chill >= 2 && this.t >= foe.hideUntil) {
          foe.chill = 0;
          foe.frozenUntil = this.t + 1.5;
          foe.dashUntil = 0;
          this.events.push({ kind: 'freeze', x: foe.x, y: foe.y, side: foe.side });
        }
        break;
    }
    if (dmg <= 0) return;
    // Every bump lands a little differently, and one in eight is a critical hit (×1.6).
    const crit = this.rng.chance(0.125);
    dmg *= this.rng.range(0.75, 1.25) * (crit ? 1.6 : 1);
    if (crit) this.events.push({ kind: 'crit', x: foe.x, y: foe.y });
    const dealt = this.damage(foe, dmg, me, dmg >= 12 || crit, pierce);
    if (me.def.id === 'mosquito' && dealt > 0) {
      const heal = Math.min(me.def.hp - me.hp, dealt * 0.5);
      if (heal > 0) {
        me.hp += heal;
        this.events.push({ kind: 'heal', x: me.x, y: me.y, amount: heal, side: me.side });
      }
    }
  }

  /** Apply damage through shells and hiding. Returns what actually came off the HP. */
  private damage(foe: Fighter, dmg: number, from: Fighter | null, big = false, pierce = false): number {
    if (this.t < foe.hideUntil) {
      foe.stored += dmg;
      return 0;
    }
    dmg *= DMG_SCALE;
    let taken = dmg;
    if (foe.shell > 0 && !pierce) {
      taken = dmg / 2;
      foe.shell -= dmg / 2;
      if (foe.shell <= 0 && !foe.healed) {
        foe.healed = true;
        foe.shell = 0;
        const heal = Math.min(20, foe.def.hp - (foe.hp - taken));
        foe.hp += heal;
        this.events.push({ kind: 'shell-break', x: foe.x, y: foe.y, side: foe.side });
        if (heal > 0) this.events.push({ kind: 'heal', x: foe.x, y: foe.y, amount: heal, side: foe.side });
      }
    }
    foe.hp -= taken;
    if (from) from.dealt += taken;
    this.events.push({ kind: 'hit', x: foe.x, y: foe.y, dmg: taken, side: foe.side, big });
    return taken;
  }

  private checkKo() {
    const [a, b] = this.f;
    if (a.hp > 0 && b.hp > 0) return;
    if (a.hp <= 0 && b.hp <= 0)
      this.winner = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : this.rng.chance(0.5) ? 0 : 1;
    else this.winner = a.hp <= 0 ? 1 : 0;
    const loser = this.f[this.winner === 0 ? 1 : 0];
    loser.hp = Math.min(0, loser.hp);
    // A double knockout goes to whoever had more left; they survive on 1 HP.
    const champ = this.f[this.winner];
    champ.hp = Math.max(1, champ.hp);
    this.events.push({ kind: 'ko', side: loser.side, x: loser.x, y: loser.y });
  }
}
