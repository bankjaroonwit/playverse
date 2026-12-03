import { Circle, World, type Body, type Contact } from 'planck';
import { DASH_COOLDOWN_MS, DASH_SPEED, SPIN_RAD_PER_S, isOut, type Vec } from './logic';

/** Planck.js world for Physics Chaos (D-006). Top-down: no gravity, damping as floor friction. */
export interface FighterDef {
  id: string;
  color: string;
  name: string;
  bot: boolean;
}

export interface Fighter extends FighterDef {
  body: Body | null;
  radius: number;
  aim: number;
  spin: 1 | -1;
  readyAt: number;
  alive: boolean;
  /** Where it fell and how far through the fall animation (0–1). */
  fall: { pos: Vec; t: number } | null;
  lastHit: { by: string; at: number } | null;
}

export interface ArenaOptions {
  ice: boolean;
  giant: boolean;
  bumpers: boolean;
}

export const BUMPERS: Vec[] = [0, 1, 2].map((i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
  return { x: Math.cos(a) * 5.2, y: Math.sin(a) * 5.2 };
});
export const BUMPER_RADIUS = 0.9;

export class Arena {
  readonly world = new World({ gravity: { x: 0, y: 0 } });
  readonly fighters = new Map<string, Fighter>();
  private readonly radius: number;

  constructor(
    private readonly opts: ArenaOptions,
    private readonly onBump: (a: Fighter, b: Fighter | null) => void,
  ) {
    this.radius = opts.giant ? 1.75 : 1.25;
    if (opts.bumpers) {
      for (const p of BUMPERS) {
        const b = this.world.createBody({ type: 'static', position: p });
        b.createFixture({ shape: new Circle(BUMPER_RADIUS), restitution: 1.1 });
      }
    }
    this.world.on('begin-contact', (c: Contact) => this.contact(c));
  }

  add(def: FighterDef, pos: Vec, aim: number): Fighter {
    const body = this.world.createBody({
      type: 'dynamic',
      position: pos,
      linearDamping: this.opts.ice ? 0.35 : 1.5,
      angularDamping: 2,
      bullet: true,
    });
    body.createFixture({ shape: new Circle(this.radius), density: 1, restitution: 0.9, friction: 0.2 });
    const f: Fighter = {
      ...def,
      body,
      radius: this.radius,
      aim,
      spin: 1,
      readyAt: 0,
      alive: true,
      fall: null,
      lastHit: null,
    };
    body.setUserData(f.id);
    this.fighters.set(def.id, f);
    return f;
  }

  /** Dash along the current aim; the spin direction flips after each dash. */
  dash(id: string, nowMs: number, cooldownMs = DASH_COOLDOWN_MS): boolean {
    const f = this.fighters.get(id);
    if (!f?.alive || !f.body || nowMs < f.readyAt) return false;
    const m = f.body.getMass();
    f.body.applyLinearImpulse(
      { x: Math.cos(f.aim) * DASH_SPEED * m, y: Math.sin(f.aim) * DASH_SPEED * m },
      f.body.getWorldCenter(),
      true,
    );
    f.spin = f.spin === 1 ? -1 : 1;
    f.readyAt = nowMs + cooldownMs;
    return true;
  }

  /** Advance physics; returns fighters that fell off this step. */
  step(dtSec: number, arenaRadius: number): Fighter[] {
    this.world.step(dtSec, 8, 3);
    const fallen: Fighter[] = [];
    for (const f of this.fighters.values()) {
      if (f.fall) f.fall.t = Math.min(1, f.fall.t + dtSec * 1.6);
      if (!f.alive || !f.body) continue;
      f.aim += f.spin * SPIN_RAD_PER_S * dtSec;
      const p = f.body.getPosition();
      if (isOut(p, arenaRadius)) {
        f.alive = false;
        f.fall = { pos: { x: p.x, y: p.y }, t: 0 };
        this.world.destroyBody(f.body);
        f.body = null;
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

  remove(id: string): void {
    const f = this.fighters.get(id);
    if (f?.body) this.world.destroyBody(f.body);
    this.fighters.delete(id);
  }

  private nowHit = 0;
  /** Game time used to stamp contacts (set by the game loop). */
  setTime(ms: number): void {
    this.nowHit = ms;
  }

  private contact(c: Contact): void {
    const a = this.fighters.get(c.getFixtureA().getBody().getUserData() as string);
    const b = this.fighters.get(c.getFixtureB().getBody().getUserData() as string);
    if (a && b) {
      a.lastHit = { by: b.id, at: this.nowHit };
      b.lastHit = { by: a.id, at: this.nowHit };
      this.onBump(a, b);
    } else if (a || b) {
      this.onBump((a ?? b)!, null);
    }
  }
}
