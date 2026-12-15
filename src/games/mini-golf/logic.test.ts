import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { HOLES } from './holes';
import { BALL_R, CHAOS_KINDS, Course, FIELD, inRect, scoreName, type GolfEvent } from './sim';

/** Roll until everything stops (or give up). */
function settle(c: Course, max = 20) {
  const events: GolfEvent[] = [];
  for (let i = 0; i < max * 60 && (c.busy || i === 0); i++) {
    c.update(1 / 60);
    events.push(...c.drain());
  }
  return events;
}

/** Try one shot from a ball's spot on a fresh course; how far from the cup it ends. */
function tryShot(hole: number, x: number, y: number, a: number, p: number) {
  const c = new Course(hole, ['a'], createRng(1));
  c.place('a');
  const b = c.ball('a');
  b.x = x;
  b.y = y;
  c.shoot('a', Math.cos(a) * p, Math.sin(a) * p);
  settle(c);
  const [cx, cy] = c.hole.cup;
  return { b, miss: b.holed ? -1 : Math.hypot(b.x - cx, b.y - cy) + (b.strokes - 1) * 40 };
}

describe('mini golf course', () => {
  it('every hole can be played out by a greedy golfer', () => {
    for (let h = 0; h < HOLES.length; h++) {
      const c = new Course(h, ['a'], createRng(1));
      c.place('a');
      let { x, y } = c.ball('a');
      let strokes = 0;
      let holed = false;
      while (!holed && strokes < 8) {
        strokes++;
        let best = { miss: Infinity, x, y };
        for (let i = 0; i < 48; i++)
          for (const p of [0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
            const r = tryShot(h, x, y, (i / 48) * Math.PI * 2, p);
            if (r.miss < best.miss) best = { miss: r.miss, x: r.b.x, y: r.b.y };
          }
        holed = best.miss < 0;
        x = best.x;
        y = best.y;
      }
      expect(holed, `hole ${h + 1} not finished`).toBe(true);
      expect(strokes, `hole ${h + 1} far too hard`).toBeLessThanOrEqual(HOLES[h]!.par + 2);
    }
  });

  it('keeps balls on the course whatever you do', () => {
    for (let h = 0; h < HOLES.length; h++) {
      const c = new Course(h, ['a', 'b'], createRng(h));
      c.place('a');
      c.place('b');
      const rng = createRng(h + 10);
      for (let s = 0; s < 12; s++) {
        const id = s % 2 ? 'b' : 'a';
        if (c.ball(id).holed) continue;
        const a = rng.range(0, Math.PI * 2);
        c.shoot(id, Math.cos(a), Math.sin(a));
        for (let i = 0; i < 60 * 15 && c.busy; i++) {
          c.update(1 / 60);
          c.drain();
          for (const b of c.balls) {
            expect(b.x).toBeGreaterThan(0);
            expect(b.x).toBeLessThan(FIELD.W);
            expect(b.y).toBeGreaterThan(0);
            expect(b.y).toBeLessThan(FIELD.H);
          }
        }
      }
    }
  });

  it('a ball that falls in the water comes back with a penalty', () => {
    const c = new Course(3, ['a'], createRng(1));
    c.place('a');
    const b = c.ball('a');
    const start = { x: b.x, y: b.y };
    c.shoot('a', 0, -0.6); // straight into the pond
    const events = settle(c);
    expect(events.some((e) => e.kind === 'splash')).toBe(true);
    expect(b.strokes).toBe(2);
    expect(Math.hypot(b.x - start.x, b.y - start.y)).toBeLessThan(13);
    expect(c.hole.water!.some((r) => inRect(r, b.x, b.y))).toBe(false);
  });

  it('a gentle putt drops but a rocket rolls over the cup', () => {
    const putt = new Course(0, ['a'], createRng(1));
    putt.place('a');
    const b = putt.ball('a');
    b.y = 40;
    putt.shoot('a', 0, -0.15);
    expect(settle(putt).some((e) => e.kind === 'cup')).toBe(true);

    const rocket = new Course(0, ['a'], createRng(1));
    rocket.place('a');
    rocket.ball('a').y = 40;
    rocket.shoot('a', 0, -1);
    let dropped = false;
    for (let i = 0; i < 6; i++) {
      rocket.update(1 / 60);
      dropped ||= rocket.drain().some((e) => e.kind === 'cup');
    }
    expect(dropped).toBe(false);
  });

  it('balls knock each other', () => {
    const c = new Course(0, ['a', 'b'], createRng(1));
    c.place('a');
    c.place('b');
    const a = c.ball('a');
    const b = c.ball('b');
    a.x = 50;
    a.y = 120;
    b.x = 50;
    b.y = 100;
    c.shoot('a', 0, -0.5);
    const events = settle(c);
    expect(events.some((e) => e.kind === 'clack')).toBe(true);
    expect(b.y).toBeLessThan(100);
  });

  it('places a second ball beside the first on the tee', () => {
    const c = new Course(0, ['a', 'b'], createRng(1));
    c.place('a');
    c.place('b');
    const [a, b] = c.balls;
    expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThan(BALL_R * 2);
  });

  it('every troublemaker runs on every hole without breaking it', () => {
    for (let h = 0; h < HOLES.length; h++)
      for (const kind of CHAOS_KINDS) {
        const c = new Course(h, ['a'], createRng(2));
        c.place('a');
        c.setChaos(kind);
        c.shoot('a', 0.3, -0.8);
        settle(c);
        const b = c.ball('a');
        expect(b.x > 0 && b.x < FIELD.W && b.y > 0 && b.y < FIELD.H, `${kind} on ${h + 1}`).toBe(true);
      }
  });

  it('names golf scores', () => {
    expect(scoreName(1, 3)).toBe('ace');
    expect(scoreName(2, 4)).toBe('eagle');
    expect(scoreName(2, 3)).toBe('birdie');
    expect(scoreName(3, 3)).toBe('par');
    expect(scoreName(4, 3)).toBe('bogey');
    expect(scoreName(6, 3)).toBe('over');
  });
});
