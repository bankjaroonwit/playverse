import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  CUT_KINDS,
  area,
  centroid,
  makePlans,
  makeShape,
  roundBonus,
  scoreCut,
  shares,
  toShapeSpace,
  turnSeconds,
  type Line,
  type Pt,
  type RoundPlan,
} from './logic';

const square: Pt[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const L = (a: Pt, b: Pt): Line => ({ a, b });

/** Does any pair of non-adjacent edges cross? */
function selfIntersects(poly: Pt[]): boolean {
  const n = poly.length;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [poly[i]!, poly[(i + 1) % n]!, poly[j]!, poly[(j + 1) % n]!];
      const d1 = cross(c, d, a);
      const d2 = cross(c, d, b);
      const d3 = cross(a, b, c);
      const d4 = cross(a, b, d);
      if (d1 * d2 < -1e-12 && d3 * d4 < -1e-12) return true;
    }
  return false;
}

describe('geometry', () => {
  it('areas and centroids', () => {
    expect(area(square)).toBe(4);
    expect(centroid(square)).toEqual([0, 0]);
  });

  it('a diagonal halves a square; an off-centre cut does not', () => {
    expect(shares(square, [L([-1, -1], [1, 1])])).toEqual([50, 50]);
    const s = shares(square, [L([0.5, -3], [0.5, 3])]);
    expect(s[0]! + s[1]!).toBeCloseTo(100);
    expect(Math.min(...s)).toBeCloseTo(25);
  });

  it('a cut that misses the shape leaves one piece of 100%', () => {
    expect(shares(square, [L([5, -1], [5, 1])]).sort()).toEqual([0, 100]);
  });

  it('two crossing cuts make four pieces that add up', () => {
    const s = shares(square, [L([0, -2], [0, 2]), L([-2, 0], [2, 0])]);
    expect(s).toEqual([25, 25, 25, 25]);
  });

  it('works for concave shapes (pieces still add to 100%)', () => {
    const u: Pt[] = [
      [-1, -1],
      [-0.5, -1],
      [-0.5, 0.5],
      [0.5, 0.5],
      [0.5, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    const s = shares(u, [L([-2, 0], [2, 0])]);
    expect(s[0]! + s[1]!).toBeCloseTo(100);
  });

  it('maps a screen cut back through the shape rotation', () => {
    const p = toShapeSpace([110, 100], [100, 100], 10, Math.PI / 2);
    expect(p[0]).toBeCloseTo(0);
    expect(p[1]).toBeCloseTo(-1);
  });
});

describe('shapes', () => {
  it('every shape is a clean, centred outline with no line of easy symmetry', () => {
    for (const kind of [...CUT_KINDS, 'pizza' as const])
      for (let seed = 1; seed < 6; seed++) {
        const s = makeShape(kind, createRng(seed), kind === 'pizza' ? 8 : 0);
        expect(selfIntersects(s.poly), `${kind} ${seed}`).toBe(false);
        const [cx, cy] = centroid(s.poly);
        expect(Math.hypot(cx, cy)).toBeLessThan(1e-6);
        expect(Math.max(...s.poly.map(([x, y]) => Math.hypot(x, y)))).toBeCloseTo(1, 5);
      }
  });

  it('a cut through the centroid is not automatically fair (shapes are warped)', () => {
    let unfair = 0;
    for (let seed = 1; seed < 20; seed++) {
      const s = makeShape('heart', createRng(seed));
      const best = Math.min(
        ...[0, 0.5, 1, 1.5, 2, 2.5, 3].map((a) => {
          const sh = shares(s.poly, [L([0, 0], [Math.cos(a), Math.sin(a)])]);
          return Math.abs(Math.min(...sh) - 50);
        }),
      );
      if (best > 0.5) unfair++;
    }
    expect(unfair).toBeGreaterThan(5);
  });

  it('pizzas have an even number of toppings', () => {
    const plans = makePlans(createRng(3), 8, 'mix', { odd: false });
    const pizza = plans.filter((p) => p.type === 'toppings');
    expect(pizza.length).toBeGreaterThan(0);
    for (const p of pizza) expect(p.shape.toppings.length % 2).toBe(0);
  });
});

describe('scoring', () => {
  const plan = (over: Partial<RoundPlan> = {}): RoundPlan => ({
    type: 'half',
    split: 50,
    shape: { ...makeShape('star', createRng(1)), poly: square, toppings: [] },
    ...over,
  });

  it('a perfect half scores 10, an off cut less, no cut 0', () => {
    expect(scoreCut(plan(), [L([-1, -1], [1, 1])])).toMatchObject({ perfect: true, points: 10 });
    expect(scoreCut(plan(), [L([0.1, -3], [0.1, 3])]).points).toBe(2); // 45/55
    expect(scoreCut(plan(), [])).toMatchObject({ points: 0, cut: false });
  });

  it('odd splits aim for the smaller share', () => {
    expect(scoreCut(plan({ split: 25 }), [L([0.5, -3], [0.5, 3])]).points).toBe(10);
  });

  it('quarters need two cuts and four equal pieces', () => {
    const q = plan({ type: 'quarters' });
    expect(scoreCut(q, [L([0, -2], [0, 2]), L([-2, 0], [2, 0])]).points).toBe(10);
    expect(scoreCut(q, [L([0, -2], [0, 2])]).points).toBe(0);
    expect(scoreCut(q, [L([0, -2], [0, 2]), L([0.5, -2], [0.5, 2])]).points).toBe(0);
  });

  it('unfair toppings cost 3 points each', () => {
    const t = plan({
      type: 'toppings',
      shape: {
        ...makeShape('pizza', createRng(1)),
        poly: square,
        toppings: [
          [-0.5, -0.5],
          [-0.5, 0.5],
          [0.5, 0.5],
          [-0.6, 0],
        ],
      },
    });
    const s = scoreCut(t, [L([0, -2], [0, 2])]);
    expect(s.toppings!.sort()).toEqual([1, 3]);
    expect(s.points).toBe(10 - 6);
  });

  it('the most accurate player gets +2', () => {
    const p = plan();
    const b = roundBonus({ a: scoreCut(p, [L([-1, -1], [1, 1])]), b: scoreCut(p, [L([0.1, -3], [0.1, 3])]) });
    expect(b).toEqual({ a: 2, b: 0 });
  });

  it('turns are shorter with the quick twist', () => {
    expect(turnSeconds('half', { quick: true })).toBeLessThan(turnSeconds('half', { quick: false }));
  });
});
