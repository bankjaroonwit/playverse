import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { COLOR_NAMES } from './names';
import {
  EMPTY,
  deltaE2000,
  familyOf,
  gradeFor,
  makeTargets,
  matchPercent,
  mixColor,
  paintColor,
  pointsFor,
  shadeOf,
  starsFor,
  toLab,
  type Amounts,
} from './logic';

const mix = (a: Partial<Amounts>) => mixColor({ ...EMPTY, ...a })!;
const hue = (rgb: [number, number, number]) => {
  const [, a, b] = toLab(rgb);
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
};

describe('paint mixing', () => {
  it('mixes like pigment: blue + yellow makes green, red + yellow orange, red + blue purple', () => {
    expect(familyOf(mix({ blue: 1, yellow: 1 }))).toBe('green');
    expect(familyOf(mix({ red: 1, yellow: 1 }))).toBe('orange');
    expect(['purple', 'blue']).toContain(familyOf(mix({ red: 1, blue: 1 })));
  });

  it('pure paints look like themselves', () => {
    expect(familyOf(paintColor('red'))).toBe('red');
    expect(familyOf(paintColor('yellow'))).toBe('yellow');
    expect(familyOf(paintColor('blue'))).toBe('blue');
    expect(familyOf(paintColor('white'))).toBe('grey');
    expect(toLab(paintColor('white'))[0]).toBeGreaterThan(95);
    expect(toLab(paintColor('black'))[0]).toBeLessThan(20);
  });

  it('white lightens and black darkens without changing the hue much', () => {
    const base = mix({ blue: 2, yellow: 1 });
    const light = mix({ blue: 2, yellow: 1, white: 2 });
    const dark = mix({ blue: 2, yellow: 1, black: 0.5 });
    expect(toLab(light)[0]).toBeGreaterThan(toLab(base)[0]);
    expect(toLab(dark)[0]).toBeLessThan(toLab(base)[0]);
    expect(Math.abs(hue(light) - hue(base))).toBeLessThan(25);
  });

  it('only the ratio matters, not the amount', () => {
    expect(mix({ red: 1, white: 2 })).toEqual(mix({ red: 2, white: 4 }));
    expect(mixColor(EMPTY)).toBeNull();
  });
});

describe('scoring', () => {
  it('measures colour difference', () => {
    const a = mix({ red: 1, yellow: 2 });
    expect(deltaE2000(a, a)).toBe(0);
    const b = mix({ red: 1, yellow: 2.25 });
    const c = mix({ red: 1, yellow: 4 });
    expect(deltaE2000(a, b)).toBeLessThan(deltaE2000(a, c));
    expect(deltaE2000(a, c)).toBeCloseTo(deltaE2000(c, a), 6);
  });

  it('turns closeness into percent, grade and points', () => {
    const target = mix({ blue: 1, white: 3 });
    expect(matchPercent(target, target)).toBe(100);
    expect(matchPercent(target, null)).toBe(0);
    expect(matchPercent(target, mix({ red: 1 }))).toBe(0);
    const near = matchPercent(target, mix({ blue: 1, white: 3.25 }));
    expect(near).toBeGreaterThan(90);
    expect(near).toBeLessThan(100);
    expect(gradeFor(100)).toBe('perfect');
    expect(pointsFor(100)).toBe(150);
    expect(pointsFor(93.4)).toBe(113);
    expect(pointsFor(50)).toBe(50);
    expect([40, 65, 84.9, 85, 94.9, 95, 100].map(starsFor)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('targets', () => {
  it('makes distinct, correctly named, reproducible targets', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const t = makeTargets(createRng(seed), 8);
      expect(t).toHaveLength(8);
      expect(new Set(t.map((x) => x.name.th)).size).toBe(8);
      for (const x of t) {
        const f = familyOf(x.rgb);
        expect(COLOR_NAMES[f][shadeOf(x.rgb, f)].map(([th]) => th)).toContain(x.name.th);
      }
      for (let i = 0; i < t.length; i++)
        for (let j = i + 1; j < t.length; j++)
          expect(deltaE2000(t[i]!.rgb, t[j]!.rgb)).toBeGreaterThanOrEqual(15);
    }
    expect(makeTargets(createRng(7), 3)).toEqual(makeTargets(createRng(7), 3));
  });

  it('spreads targets over every colour group and most names', () => {
    const families = new Map<string, number>();
    const names = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      for (const t of makeTargets(createRng(seed), 3)) {
        families.set(familyOf(t.rgb), (families.get(familyOf(t.rgb)) ?? 0) + 1);
        names.add(t.name.th);
      }
    }
    expect(families.size).toBe(10);
    for (const n of families.values()) expect(n).toBeGreaterThan(900 * 0.03);
    expect(names.size).toBeGreaterThan(120);
    // No group twice in one game while others are left.
    for (let seed = 1; seed <= 50; seed++) {
      const fams = makeTargets(createRng(seed), 5).map((t) => familyOf(t.rgb));
      expect(new Set(fams).size).toBe(5);
    }
  });

  it('avoids names from recent games', () => {
    const recent = makeTargets(createRng(3), 8).map((t) => t.name.th);
    for (let seed = 10; seed < 30; seed++) {
      for (const t of makeTargets(createRng(seed), 5, recent)) expect(recent).not.toContain(t.name.th);
    }
  });
});
