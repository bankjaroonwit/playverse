import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  Arena,
  Bot,
  FLIP_EVERY_S,
  KILL_PTS,
  MIN_LEN,
  R,
  RESPAWN_S,
  SPEED,
  START_LEN,
  W,
  ZONE_FIRST_S,
  type Ev,
  type Mods,
  type Pt,
} from './logic';

const OFF: Mods = { wrap: false, flip: false, poison: false, squeeze: false };
const H = 32;
const make = (n = 2, mods: Partial<Mods> = {}, seed = 1, length = 60) => {
  const a = new Arena(createRng(seed), H, n, { ...OFF, ...mods }, SPEED.normal, length);
  a.food = [];
  for (const s of a.snakes) s.shield = 0;
  return a;
};
const run = (a: Arena, s: number, each?: () => void) => {
  const evs: Ev[] = [];
  for (let k = 0; k < s; k += 1 / 60) {
    each?.();
    evs.push(...a.step(1 / 60));
  }
  return evs;
};
const put = (a: Arena, i: number, x: number, y: number, dir: number, trail: Pt[] = []) =>
  Object.assign(a.snakes[i]!, { x, y, dir, trail, shield: 0 });
const of = <T extends Ev['type']>(evs: Ev[], type: T) =>
  evs.filter((e): e is Extract<Ev, { type: T }> => e.type === type);

describe('snake turf: moving', () => {
  it('left alone, circles on the spot and never dies', () => {
    const a = make(1);
    put(a, 0, 10, 16, 0);
    expect(of(run(a, 20), 'die')).toHaveLength(0);
    expect(Math.hypot(a.snakes[0]!.x - 10, a.snakes[0]!.y - 16)).toBeLessThan(4);
  });
  it('a press flips the curve; holding goes straight, faster, and burns tail', () => {
    const a = make(1);
    put(a, 0, 4, 16, 0);
    const s = a.snakes[0]!;
    const side = s.side;
    a.press(0);
    expect(s.side).toBe(-side);
    run(a, 0.5);
    expect(s.y).toBeCloseTo(16);
    expect(s.x - 4).toBeGreaterThan(SPEED.normal * 0.5 * 1.3);
    expect(s.len).toBeLessThan(START_LEN + 0.7);
    a.release(0);
    run(a, 0.3);
    expect(Math.sign(s.dir)).toBe(-side);
  });
  it('never burns below the minimum', () => {
    const a = make(1, { wrap: true });
    a.press(0);
    run(a, 1, () => (a.food = []));
    a.snakes[0]!.len = MIN_LEN + 0.01;
    run(a, 2, () => (a.food = []));
    expect(a.snakes[0]!.len).toBeGreaterThanOrEqual(MIN_LEN);
  });
});

describe('snake turf: crashing', () => {
  it('the wall kills, leaves food, and the snake comes back shielded', () => {
    const a = make(1);
    put(a, 0, W - 2, 16, 0);
    a.press(0);
    const evs = run(a, 0.5);
    expect(of(evs, 'die')[0]).toMatchObject({ i: 0, how: 'wall', by: null });
    a.release(0);
    expect(of(run(a, RESPAWN_S), 'spawn')).toHaveLength(1);
    expect(a.snakes[0]!.shield).toBeGreaterThan(1);
  });
  it('with open walls you come out the other side', () => {
    const a = make(1, { wrap: true });
    put(a, 0, W - 1, 16, 0);
    a.press(0);
    expect(of(run(a, 0.5), 'die')).toHaveLength(0);
    expect(a.snakes[0]!.x).toBeLessThan(W / 2);
  });
  it("hitting a friend's body pays the friend", () => {
    const a = make(2);
    put(a, 0, 7, 16, 0);
    a.press(0);
    // A long wall of snake standing in the way, its head well clear.
    const wall = Array.from({ length: 40 }, (_, k) => ({ x: 10, y: 12 + k * 0.25 }));
    put(a, 1, 10, 11.7, -Math.PI / 2, wall);
    a.snakes[1]!.len = 12;
    const evs = run(a, 0.5);
    expect(of(evs, 'die')).toEqual([expect.objectContaining({ i: 0, by: 1, how: 'body' })]);
    expect(of(evs, 'kill')).toEqual([{ type: 'kill', i: 1, n: KILL_PTS }]);
    expect(a.snakes[1]!.score).toBeGreaterThanOrEqual(KILL_PTS);
  });
  it('head-on takes both and pays nobody', () => {
    const a = make(2);
    put(a, 0, 7, 16, 0);
    put(a, 1, 13, 16, Math.PI);
    a.press(0);
    a.press(1);
    const evs = run(a, 0.6);
    expect(of(evs, 'die')).toHaveLength(2);
    expect(of(evs, 'kill')).toHaveLength(0);
  });
  it('a shield passes through', () => {
    const a = make(2);
    put(a, 0, 7, 16, 0);
    put(a, 1, 13, 16, Math.PI);
    a.snakes[0]!.shield = 2;
    a.press(0);
    a.press(1);
    expect(of(run(a, 0.6), 'die')).toHaveLength(0);
  });
});

describe('snake turf: points', () => {
  it('food is worth 1, gold 5, poison halves you, and all is double at the end', () => {
    const a = make(1, {}, 1, 60);
    const eat = (kind: 'bean' | 'gold' | 'poison') => {
      const s = a.snakes[0]!;
      put(a, 0, 10, 16, 0);
      a.food = [{ id: 1, kind, hue: 0, x: 10.2, y: 16 }];
      return of(a.step(1 / 60), 'eat')[0]!.n + 0 * s.len;
    };
    expect(eat('bean')).toBe(1);
    expect(eat('gold')).toBe(5);
    a.snakes[0]!.len = 20;
    expect(eat('poison')).toBe(0);
    expect(a.snakes[0]!.len).toBeCloseTo(10);
    a.t = 50;
    expect(eat('bean')).toBe(2);
  });
  it('the golden patch pays one snake alone, nobody when shared', () => {
    const a = make(2);
    run(a, ZONE_FIRST_S + 0.1);
    a.zone = { x: 10, y: 16, t: 0, holder: null, crowded: false, acc: 0 };
    const clear = () => (a.food = []);
    put(a, 0, 10, 15, 0);
    put(a, 1, 3.5, 5, 0);
    a.snakes[1]!.dead = 0;
    expect(of(run(a, 2.1, clear), 'hold').map((e) => e.i)).toEqual([0, 0, 0, 0]);
    put(a, 0, 10, 14.5, 0);
    put(a, 1, 10, 17.5, Math.PI);
    a.snakes[0]!.shield = a.snakes[1]!.shield = 5;
    a.step(1 / 60);
    expect(a.zone.crowded).toBe(true);
    expect(a.zone.holder).toBe(null);
  });
});

describe('snake turf: troublemakers', () => {
  it('flip turns every snake, after a warning', () => {
    const a = make(2, { flip: true });
    const before = a.snakes.map((s) => s.side);
    const evs = run(a, FLIP_EVERY_S + 0.05);
    const order = evs.filter((e) => e.type === 'flip' || e.type === 'flipWarn').map((e) => e.type);
    expect(order).toEqual(['flipWarn', 'flip']);
    expect(a.snakes.map((s) => s.side)).toEqual(before.map((s) => -s));
  });
  it('closing walls keep food, patch and new snakes inside', () => {
    const a = make(3, { squeeze: true, poison: true }, 5);
    run(a, 58, () => {
      const q = a.box();
      for (const f of a.food) expect(f.x).toBeGreaterThanOrEqual(q.x0 - 0.1);
      for (const s of a.snakes)
        if (s.dead <= 0) {
          expect(s.x).toBeGreaterThan(q.x0 + R - 0.6);
          expect(s.x).toBeLessThan(q.x1 - R + 0.6);
        }
    });
    expect(a.box().x0).toBeGreaterThan(3);
  });
});

describe('snake turf: computer snakes', () => {
  it('live a while, eat, and finish every mix of troublemakers', { timeout: 60_000 }, () => {
    let deaths = 0;
    let score = 0;
    let n = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const on = (b: number) => Boolean(seed & b);
      const rng = createRng(seed);
      const mods = { wrap: on(1), flip: on(2), poison: on(4), squeeze: on(8) };
      const a = new Arena(rng, H, 4, mods, SPEED.normal, 60);
      const bots = a.snakes.map(() => new Bot(rng, 0.5));
      const evs = run(a, 61, () => bots.forEach((b, i) => b.think(a, i, 1 / 60)));
      expect(of(evs, 'time')).toHaveLength(1);
      for (const s of a.snakes) {
        deaths += s.deaths;
        score += s.score;
        n++;
      }
    }
    expect(deaths / n).toBeLessThan(7);
    expect(score / n).toBeGreaterThan(25);
  });
});
