import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CLEAR_POINTS,
  FLAG_GAP,
  FLAG_POINTS,
  STAR_POINTS,
  TAU,
  angleGap,
  impactAngle,
  makePlanet,
  planetSpec,
  plant,
  spinVelocity,
  type Planet,
} from './logic';

const NO_MODS = { fast: false, chaos: false, rocks: false };
const rotFor = (angle: number) => Math.PI / 2 - angle; // rotation that puts `angle` at the landing spot

function emptyPlanet(flags: number, stars: number[] = []): Planet {
  return { spec: { ...planetSpec(0, NO_MODS), flags }, pins: [], stars, left: flags };
}

describe('angles', () => {
  it('measures the short way round', () => {
    expect(angleGap(0.1, TAU - 0.1)).toBeCloseTo(0.2);
    expect(angleGap(1, 2)).toBeCloseTo(1);
    expect(angleGap(0, Math.PI)).toBeCloseTo(Math.PI);
  });

  it('the landing spot turns against the planet', () => {
    expect(impactAngle(0)).toBeCloseTo(Math.PI / 2);
    expect(impactAngle(Math.PI / 2)).toBeCloseTo(0);
    expect(impactAngle(rotFor(2))).toBeCloseTo(2);
  });
});

describe('planting flags', () => {
  it('sticks, then crashes into a flag that is too close', () => {
    let p = emptyPlanet(5);
    const first = plant(p, rotFor(1));
    expect(first.kind).toBe('stuck');
    p = first.planet;
    expect(plant(p, rotFor(1 + FLAG_GAP * 0.5)).kind).toBe('crash');
    expect(plant(p, rotFor(1 + FLAG_GAP * 1.1)).kind).toBe('stuck');
  });

  it('alien flags count as obstacles too', () => {
    const p: Planet = { ...emptyPlanet(3), pins: [{ angle: 4, mine: false }] };
    expect(plant(p, rotFor(4.05)).kind).toBe('crash');
  });

  it('stars give a bonus and disappear; the last flag clears the planet', () => {
    let p = emptyPlanet(2, [3]);
    const a = plant(p, rotFor(3.1));
    expect(a).toMatchObject({ kind: 'stuck', star: 0, cleared: false, points: FLAG_POINTS + STAR_POINTS });
    p = a.planet;
    expect(p.stars).toEqual([]);
    const b = plant(p, rotFor(5));
    expect(b).toMatchObject({ kind: 'stuck', star: null, cleared: true, points: FLAG_POINTS + CLEAR_POINTS });
    expect(b.planet.left).toBe(0);
  });
});

describe('planets', () => {
  it('get harder: more flags, blockers and speed; every fifth is a boss', () => {
    const first = planetSpec(0, NO_MODS);
    const later = planetSpec(7, NO_MODS);
    expect(first).toMatchObject({ boss: false, flags: 5, blockers: 0, pattern: 'steady' });
    expect(later.flags).toBeGreaterThan(first.flags);
    expect(later.blockers).toBeGreaterThan(first.blockers);
    expect(later.speed).toBeGreaterThan(first.speed);
    expect(planetSpec(4, NO_MODS)).toMatchObject({ boss: true, flags: 10, pattern: 'jerk' });
    expect(planetSpec(9, NO_MODS).boss).toBe(true);
    expect(planetSpec(30, NO_MODS).speed).toBeLessThanOrEqual(3.4);
  });

  it('modifiers: faster, chaotic spins, extra blockers', () => {
    const base = planetSpec(2, NO_MODS);
    expect(planetSpec(2, { ...NO_MODS, fast: true }).speed).toBeGreaterThan(base.speed);
    expect(['swing', 'jerk']).toContain(planetSpec(2, { ...NO_MODS, chaos: true }).pattern);
    expect(planetSpec(2, { ...NO_MODS, rocks: true }).blockers).toBe(base.blockers + 2);
  });

  it('blockers are spread out and the first throw is always safe', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const spec = planetSpec(9, { ...NO_MODS, rocks: true });
      const p = makePlanet(createRng(seed), spec);
      expect(p.pins).toHaveLength(spec.blockers);
      expect(p.stars).toHaveLength(spec.stars);
      expect(plant(p, 0).kind).toBe('stuck');
      for (let i = 0; i < p.pins.length; i++)
        for (let j = i + 1; j < p.pins.length; j++)
          expect(angleGap(p.pins[i]!.angle, p.pins[j]!.angle)).toBeGreaterThan(FLAG_GAP);
    }
  });

  it('the same seed builds the same planets (fair turns)', () => {
    const spec = planetSpec(3, NO_MODS);
    expect(makePlanet(createRng(7), spec)).toEqual(makePlanet(createRng(7), spec));
  });

  it('spin patterns: steady keeps going, swing and jerk reverse at times', () => {
    const spec = planetSpec(0, NO_MODS);
    expect(spinVelocity(spec, 0)).toBe(spinVelocity(spec, 3));
    const sample = (pattern: 'swing' | 'jerk') =>
      Array.from({ length: 200 }, (_, i) => spinVelocity({ ...spec, pattern }, i * 0.05));
    for (const p of ['swing', 'jerk'] as const) {
      const v = sample(p);
      expect(v.some((x) => x > 0.1)).toBe(true);
      expect(v.some((x) => x < -0.1)).toBe(true);
    }
    expect(sample('jerk').some((x) => Math.abs(x) < 0.01)).toBe(true);
  });
});
