import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  SCENES,
  SPECS,
  blocked,
  createWorld,
  sceneOrder,
  PICKS,
  bucketOf,
  forecast,
  liveStatus,
  makeLine,
  scorePicks,
  spawn,
  stepWorld,
  type World,
  type WorldOptions,
} from './logic';

const OPTS: WorldOptions = { density: 'normal', chaos: false, busStop: false };
const soi = SCENES[0]!;

function emptyWorld(opts: WorldOptions = OPTS): World {
  const w = createWorld(soi, opts, createRng(1));
  w.vehicles = [];
  w.nextSpawn = 1e9; // no random traffic
  return w;
}

/** Run counting for `sec` seconds; returns the world. */
function count(w: World, sec: number, rush = true) {
  const rng = createRng(3);
  w.counting = true;
  // Far from the end, so no last-seconds rush, unless asked for.
  for (let t = 0; t < sec; t += 0.05) stepWorld(w, 0.05, rng, rush ? sec - t : 60);
  return w;
}

describe('the four picks', () => {
  const line = { low: 19, high: 23 };

  it('puts every count in exactly one box', () => {
    expect(bucketOf(12, line)).toBe('under');
    expect(bucketOf(18, line)).toBe('under');
    expect(bucketOf(19, line)).toBe('exact');
    expect(bucketOf(20, line)).toBe('range');
    expect(bucketOf(22, line)).toBe('range');
    expect(bucketOf(23, line)).toBe('exact');
    expect(bucketOf(24, line)).toBe('over');
  });

  it('decides picks early as the count climbs', () => {
    expect(liveStatus('under', 18, line)).toBe('alive');
    expect(liveStatus('under', 19, line)).toBe('lost');
    expect(liveStatus('range', 23, line)).toBe('lost');
    expect(liveStatus('over', 23, line)).toBe('alive');
    expect(liveStatus('over', 24, line)).toBe('won');
    expect(liveStatus('exact', 24, line)).toBe('lost');
    expect(liveStatus('exact', 21, line)).toBe('alive');
  });

  it('pays riskier boxes more; no pick scores 0', () => {
    const s = scorePicks({ a: 'exact', b: 'range', c: 'over' }, ['a', 'b', 'c', 'd'], 23, line);
    expect(s.a).toEqual({ pick: 'exact', won: true, points: 6 });
    expect(s.b!.points).toBe(0);
    expect(s.d).toEqual({ pick: null, won: false, points: 0 });
    expect(scorePicks({ a: 'range' }, ['a'], 21, line).a!.points).toBe(3);
    expect(scorePicks({ a: 'under' }, ['a'], 3, line).a!.points).toBe(2);
  });

  it('edge numbers sit around the forecast with a sensible gap', () => {
    for (let s = 1; s < 30; s++) {
      const l = makeLine(40, createRng(s));
      expect(l.high - l.low).toBe(6);
      expect(Math.abs((l.low + l.high) / 2 - 40)).toBeLessThanOrEqual(2);
    }
    const small = makeLine(5, createRng(1));
    expect(small.low).toBeGreaterThan(0);
  });

  it('every box wins sometimes over many real rounds', () => {
    const wins: Record<string, number> = { under: 0, range: 0, over: 0, exact: 0 };
    for (let s = 1; s <= 60; s++) {
      const scene = SCENES[s % SCENES.length]!;
      const w = createWorld(scene, OPTS, createRng(s));
      const line = makeLine(forecast(w, 15, createRng(s + 1000)), createRng(s + 2000));
      count(w, 15);
      wins[bucketOf(w.count, line)]! += 1;
    }
    for (const k of PICKS) expect(wins[k], k).toBeGreaterThan(2);
  });
});

describe('traffic', () => {
  it('counts a vehicle once when it crosses the line, police count 3', () => {
    const w = emptyWorld();
    spawn(w, createRng(5), 'car', soi.lineZ + 5, {}, 0);
    spawn(w, createRng(6), 'police', soi.lineZ + 5, {}, 2);
    count(w, 3, false);
    expect(w.count).toBe(1 + 3);
  });

  it('does not count crossings while counting is off', () => {
    const w = emptyWorld();
    spawn(w, createRng(5), 'car', soi.lineZ + 2, {}, 1);
    const rng = createRng(2);
    for (let i = 0; i < 40; i++) stepWorld(w, 0.05, rng, null);
    expect(w.count).toBe(0);
    count(w, 2, false);
    expect(w.count).toBe(0);
  });

  it('never lets two vehicles in the same path overlap', () => {
    const w = createWorld(soi, { density: 'heavy', chaos: true, busStop: true }, createRng(9));
    const rng = createRng(4);
    w.counting = true;
    for (let t = 0; t < 30; t += 0.05) {
      stepWorld(w, 0.05, rng, 30 - t);
      for (const a of w.vehicles)
        for (const b of w.vehicles) {
          if (a === b || b.z < a.z) continue;
          const sideBySide = Math.abs(a.x - b.x) >= (SPECS[a.kind].w + SPECS[b.kind].w) / 2 + 0.25;
          expect(sideBySide || b.z >= a.z + SPECS[a.kind].L).toBe(true);
        }
    }
  });

  it('spawning refuses a spot that is taken', () => {
    const w = emptyWorld();
    const car = spawn(w, createRng(1), 'car', 50, {}, 1)!;
    expect(blocked(w, 'car', car.x, 52)).toBe(true);
    expect(blocked(w, 'car', car.x, 60)).toBe(false);
  });

  it('the bus stop holds the bus for a few seconds', () => {
    const w = emptyWorld({ ...OPTS, busStop: true });
    count(w, 6);
    const bus = w.vehicles.find((v) => v.kind === 'bus' && v.stopAt !== undefined);
    expect(bus?.stopUntil).toBeDefined();
  });

  it('the last-seconds rush sends riders across the line near the end', () => {
    const w = emptyWorld();
    const rng = createRng(11);
    w.counting = true;
    const times: number[] = [];
    for (let t = 0; t < 15; t += 0.05) {
      stepWorld(w, 0.05, rng, 15 - t);
      for (const c of w.crossings) if (c.kind === 'rider') times.push(t);
    }
    expect(times.length).toBeGreaterThan(3);
    expect(times.every((t) => t > 9)).toBe(true);
  });

  it('a busy road gives a sensible count for 15 seconds on every camera', () => {
    for (const scene of SCENES) {
      const w = createWorld(scene, OPTS, createRng(21));
      count(w, 15);
      expect(w.count, scene.id).toBeGreaterThan(8);
      expect(w.count, scene.id).toBeLessThan(120);
    }
  });
});

describe('scenes', () => {
  it('uses every camera before repeating, never the same twice in a row', () => {
    const order = sceneOrder(createRng(3), 9);
    expect(new Set(order.slice(0, SCENES.length).map((s) => s.id)).size).toBe(SCENES.length);
    for (let i = 1; i < order.length; i++) expect(order[i]!.id).not.toBe(order[i - 1]!.id);
  });
});
