import { Box, Circle, World, type Body, type Contact, type Fixture } from 'planck';
import {
  DASH_COOLDOWN_MS,
  POWER_DURATION_MS,
  SPIN_RAD_PER_S,
  assistAim,
  dashSpeed,
  isOut,
  teetering,
  type Hazard,
  type PowerKind,
  type Vec,
} from './logic';

/** Planck.js world for Physics Chaos (D-006). Top-down: no gravity, damping as floor friction. */
export interface FighterDef {
  id: string;
  color: string;
  name: string;
  bot: boolean;
}

export interface Fighter extends FighterDef {
  body: Body | null;
  fixture: Fixture | null;
  radius: number;
  aim: number;
  spin: 1 | -1;
  readyAt: number;
  /** Game time the button was pressed (charging), or null. */
  chargeFrom: number | null;
  alive: boolean;
  /** Active power-up and when it runs out. */
  power: { kind: Exclude<PowerKind, 'boom'>; until: number } | null;
  teeter: boolean;
  /** Where it fell and how far through the fall animation (0–1). */
  fall: { pos: Vec; t: number } | null;
  lastHit: { by: string; at: number } | null;
}

export interface ArenaOptions {
  ice: boolean;
  giant: boolean;
  hazard: Hazard;
}

export interface Bump {
  a: Fighter;
  b: Fighter | null;
  at: Vec;
  strength: number;
}

export const BUMPERS: Vec[] = [0, 1, 2].map((i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
  return { x: Math.cos(a) * 5.2, y: Math.sin(a) * 5.2 };
});
export const BUMPER_RADIUS = 0.9;
export const SWEEPER_LENGTH = 15;
export const SWEEPER_WIDTH = 0.55;
const SWEEPER_SPEED = 0.9;

export class Arena {
  readonly world = new World({ gravity: { x: 0, y: 0 } });
  readonly fighters = new Map<string, Fighter>();
  readonly baseRadius: number;
  sweeper: Body | null = null;
  private now = 0;

  constructor(
    private readonly opts: ArenaOptions,
    private readonly onBump: (bump: Bump) => void,
  ) {
    this.baseRadius = opts.giant ? 1.75 : 1.25;
    this.addHazard(opts.hazard);
    this.world.on('begin-contact', (c: Contact) => this.contact(c));
  }

  readonly hazards = new Set<Hazard>();

  /** Hazards only ever get added (solo escalates mid-fight). */
  addHazard(h: Hazard): void {
    if (h === 'none' || this.hazards.has(h)) return;
    this.hazards.add(h);
    if (h === 'bumpers') {
      for (const p of BUMPERS) {
        const b = this.world.createBody({ type: 'static', position: p });
        b.createFixture({ shape: new Circle(BUMPER_RADIUS), restitution: 1.15 });
        b.setUserData('bumper');
      }
    }
    if (h === 'sweeper') {
      const s = this.world.createBody({ type: 'kinematic', position: { x: 0, y: 0 } });
      s.createFixture({ shape: new Box(SWEEPER_LENGTH / 2, SWEEPER_WIDTH / 2), restitution: 0.6 });
      s.setAngularVelocity(SWEEPER_SPEED);
      s.setUserData('sweeper');
      this.sweeper = s;
    }
  }

  add(def: FighterDef, pos: Vec, aim: number): Fighter {
    const body = this.world.createBody({
      type: 'dynamic',
      position: pos,
      linearDamping: this.damping(false),
      angularDamping: 2,
      bullet: true,
    });
    const f: Fighter = {
      ...def,
      body,
      fixture: null,
      radius: this.baseRadius,
      aim,
      spin: 1,
      readyAt: 0,
      chargeFrom: null,
      alive: true,
      power: null,
      teeter: false,
      fall: null,
      lastHit: null,
    };
    body.setUserData(f.id);
    this.fighters.set(def.id, f);
    this.shape(f);
    return f;
  }

  private damping(teeter: boolean): number {
    const base = this.opts.ice ? 0.35 : 1.5;
    return teeter ? base + 2.6 : base;
  }

  /** (Re)build the fighter's circle for its current power-up. */
  private shape(f: Fighter): void {
    if (!f.body) return;
    if (f.fixture) f.body.destroyFixture(f.fixture);
    const big = f.power?.kind === 'big';
    const heavy = f.power?.kind === 'heavy';
    f.radius = this.baseRadius * (big ? 1.45 : 1);
    f.fixture = f.body.createFixture({
      shape: new Circle(f.radius),
      density: heavy ? 3.2 : 1,
      restitution: 0.9,
      friction: 0.2,
    });
  }

  givePower(f: Fighter, kind: PowerKind): void {
    if (!f.alive || !f.body) return;
    if (kind === 'boom') return this.shockwave(f);
    f.power = { kind, until: this.now + POWER_DURATION_MS };
    this.shape(f);
  }

  /** Push everyone near `f` away from it. */
  private shockwave(f: Fighter): void {
    const c = f.body!.getPosition();
    for (const o of this.fighters.values()) {
      if (o === f || !o.alive || !o.body) continue;
      const p = o.body.getPosition();
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d > 7) continue;
      const k = (1 - d / 7) * 20 * o.body.getMass();
      o.body.applyLinearImpulse({ x: (dx / d) * k, y: (dy / d) * k }, o.body.getWorldCenter(), true);
      o.lastHit = { by: f.id, at: this.now };
    }
  }

  /** Start charging: the arrow stops so the player can see where they will go. */
  press(id: string): void {
    const f = this.fighters.get(id);
    if (!f?.alive || this.now < f.readyAt) return;
    f.chargeFrom = this.now;
  }

  /** Charge level 0–1 for drawing. */
  charge(f: Fighter, chargeMs: number): number {
    return f.chargeFrom === null ? 0 : Math.min(1, (this.now - f.chargeFrom) / chargeMs);
  }

  /** Release: dash along the (assisted) aim with charged power. Returns true if it dashed. */
  release(id: string, cooldownMs = DASH_COOLDOWN_MS): boolean {
    const f = this.fighters.get(id);
    if (!f || f.chargeFrom === null) return false;
    const held = this.now - f.chargeFrom;
    f.chargeFrom = null;
    if (!f.alive || !f.body) return false;
    const self = f.body.getPosition();
    const others = [...this.fighters.values()]
      .filter((o) => o !== f && o.alive && o.body && (f.bot ? !o.bot : true))
      .map((o) => this.position(o));
    const dir = f.bot ? f.aim : assistAim({ x: self.x, y: self.y }, f.aim, others);
    const turbo = f.power?.kind === 'turbo';
    const v = dashSpeed(held, turbo);
    const m = f.body.getMass();
    f.body.applyLinearImpulse(
      { x: Math.cos(dir) * v * m, y: Math.sin(dir) * v * m },
      f.body.getWorldCenter(),
      true,
    );
    f.aim = dir;
    f.spin = f.spin === 1 ? -1 : 1;
    f.readyAt = this.now + (turbo ? cooldownMs * 0.5 : cooldownMs);
    return true;
  }

  /** Bots: press and release in one go with a given charge. */
  botDash(id: string, chargeMs: number, cooldownMs: number): boolean {
    const f = this.fighters.get(id);
    if (!f?.alive || this.now < f.readyAt) return false;
    f.chargeFrom = this.now - chargeMs;
    return this.release(id, cooldownMs);
  }

  setTime(ms: number): void {
    this.now = ms;
  }

  /** Advance physics; returns fighters that fell off this step. */
  step(dtSec: number, arenaRadius: number): Fighter[] {
    this.world.step(dtSec, 8, 3);
    const fallen: Fighter[] = [];
    for (const f of this.fighters.values()) {
      if (f.fall) f.fall.t = Math.min(1, f.fall.t + dtSec * 1.4);
      if (!f.alive || !f.body) continue;
      if (f.power && this.now >= f.power.until) {
        f.power = null;
        this.shape(f);
      }
      if (f.chargeFrom === null) f.aim += f.spin * SPIN_RAD_PER_S * dtSec;
      const p = f.body.getPosition();
      const v = f.body.getLinearVelocity();
      const teeter = teetering(p, v, arenaRadius);
      if (teeter !== f.teeter) {
        f.teeter = teeter;
        f.body.setLinearDamping(this.damping(teeter));
      }
      if (isOut(p, arenaRadius)) {
        f.alive = false;
        f.chargeFrom = null;
        f.fall = { pos: { x: p.x, y: p.y }, t: 0 };
        this.world.destroyBody(f.body);
        f.body = null;
        f.fixture = null;
        fallen.push(f);
      }
    }
    return fallen;
  }

  position(f: Fighter): Vec {
    if (f.body) {
      const p = f.body.getPosition();
      return { x: p.x, y: p.y };
    }
    return f.fall?.pos ?? { x: 0, y: 0 };
  }

  velocity(f: Fighter): Vec {
    const v = f.body?.getLinearVelocity();
    return v ? { x: v.x, y: v.y } : { x: 0, y: 0 };
  }

  sweeperAngle(): number {
    return this.sweeper?.getAngle() ?? 0;
  }

  remove(id: string): void {
    const f = this.fighters.get(id);
    if (f?.body) this.world.destroyBody(f.body);
    this.fighters.delete(id);
  }

  private contact(c: Contact): void {
    const ba = c.getFixtureA().getBody();
    const bb = c.getFixtureB().getBody();
    const a = this.fighters.get(ba.getUserData() as string);
    const b = this.fighters.get(bb.getUserData() as string);
    const pa = ba.getPosition();
    const pb = bb.getPosition();
    const va = ba.getLinearVelocity();
    const vb = bb.getLinearVelocity();
    const strength = Math.hypot(va.x - vb.x, va.y - vb.y);
    const at = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
    if (a && b) {
      a.lastHit = { by: b.id, at: this.now };
      b.lastHit = { by: a.id, at: this.now };
      this.onBump({ a, b, at, strength });
    } else if (a || b) {
      const f = (a ?? b)!;
      this.onBump({ a: f, b: null, at: a ? pa : pb, strength });
    }
  }
}
