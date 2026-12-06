import type { GameResult, LocalizedText } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';

/**
 * Fair Slice: pure geometry and rules. A shape is a polygon in "shape space" (centred on
 * its area centroid, radius about 1). A cut is an infinite straight line; the share of
 * the area on each side comes from clipping the polygon to a half-plane, which is exact
 * for concave shapes too (a concave piece may come out as several islands; their areas
 * still add up correctly).
 */

export type Pt = [number, number];

export interface Line {
  a: Pt;
  b: Pt;
}

// ------------------------------------------------------------------ geometry

export function area(poly: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]!;
    const [x2, y2] = poly[(i + 1) % poly.length]!;
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

export function centroid(poly: readonly Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]!;
    const [x2, y2] = poly[(i + 1) % poly.length]!;
    const c = x1 * y2 - x2 * y1;
    a += c;
    cx += (x1 + x2) * c;
    cy += (y1 + y2) * c;
  }
  if (Math.abs(a) < 1e-12) {
    const n = Math.max(1, poly.length);
    return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/** Which side of the line a point is on: > 0 left, < 0 right. */
export const side = (l: Line, p: Pt) =>
  (l.b[0] - l.a[0]) * (p[1] - l.a[1]) - (l.b[1] - l.a[1]) * (p[0] - l.a[0]);

/** Sutherland–Hodgman: the part of the polygon on one side of the line. */
export function clip(poly: readonly Pt[], l: Line, keepLeft: boolean): Pt[] {
  const out: Pt[] = [];
  const s = (p: Pt) => (keepLeft ? side(l, p) : -side(l, p));
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const sp = s(p);
    const sq = s(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** Pieces made by the cuts: 2 for one line, 4 (some maybe empty) for two. */
export function pieces(poly: readonly Pt[], lines: readonly Line[]): Pt[][] {
  let parts: Pt[][] = [[...poly]];
  for (const l of lines) parts = parts.flatMap((p) => [clip(p, l, true), clip(p, l, false)]);
  return parts;
}

/** Each piece's share of the whole, in percent. */
export function shares(poly: readonly Pt[], lines: readonly Line[]): number[] {
  const total = area(poly);
  return pieces(poly, lines).map((p) => (p.length < 3 ? 0 : (100 * area(p)) / total));
}

// ------------------------------------------------------------------ shapes

export type ShapeKind =
  | 'fish'
  | 'heart'
  | 'croissant'
  | 'icecream'
  | 'cloud'
  | 'star'
  | 'banana'
  | 'drumstick'
  | 'island'
  | 'pizza';

export interface Decor {
  /** Filled polygons (e.g. the cone of an ice cream), drawn clipped to each piece. */
  fills: { pts: Pt[]; color: string }[];
  dots: { p: Pt; r: number; color: string }[];
  strokes: { pts: Pt[]; color: string; w: number }[];
}

export interface Shape {
  kind: ShapeKind;
  name: LocalizedText;
  poly: Pt[];
  fill: string;
  decor: Decor;
  /** Toppings that must be shared fairly too (pizza rounds). */
  toppings: Pt[];
}

export const SHAPE_NAMES: Record<ShapeKind, LocalizedText> = {
  fish: { th: 'ปลาทู', en: 'Mackerel' },
  heart: { th: 'เค้กหัวใจ', en: 'Heart cake' },
  croissant: { th: 'ครัวซองต์', en: 'Croissant' },
  icecream: { th: 'ไอศกรีม', en: 'Ice cream' },
  cloud: { th: 'สายไหม', en: 'Cotton candy' },
  star: { th: 'คุกกี้ดาว', en: 'Star cookie' },
  banana: { th: 'กล้วยหอม', en: 'Banana' },
  drumstick: { th: 'น่องไก่ทอด', en: 'Fried drumstick' },
  island: { th: 'เกาะสมบัติ', en: 'Treasure island' },
  pizza: { th: 'พิซซ่า', en: 'Pizza' },
};

const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt;
  });

const emptyDecor = (): Decor => ({ fills: [], dots: [], strokes: [] });

/** Base outline and decoration of each shape (y points down, before randomising). */
function baseShape(kind: ShapeKind, rng: SeededRng): { poly: Pt[]; fill: string; decor: Decor } {
  const decor = emptyDecor();
  switch (kind) {
    case 'fish': {
      // Body from the upper left round the nose to the lower left, then the tail.
      const body = arc(0.15, 0, 0.85, 0.42, -Math.PI + 0.35, Math.PI - 0.35, 40);
      const poly: Pt[] = [...body, [-1.05, 0.48], [-0.88, 0], [-1.05, -0.48]];
      decor.dots.push(
        { p: [0.72, -0.1], r: 0.08, color: '#231942' },
        { p: [0.74, -0.12], r: 0.025, color: '#fff' },
      );
      decor.strokes.push({ pts: arc(0.45, 0, 0.18, 0.3, -1.2, 1.2, 10), color: '#5b7f96', w: 0.035 });
      for (let i = 0; i < 4; i++)
        decor.strokes.push({
          pts: [
            [-0.3 + i * 0.22, -0.34],
            [-0.18 + i * 0.22, -0.1],
          ],
          color: '#5b7f96',
          w: 0.03,
        });
      return { poly, fill: '#a9c7da', decor };
    }
    case 'heart': {
      const poly: Pt[] = Array.from({ length: 60 }, (_, i) => {
        const t = (i / 60) * Math.PI * 2;
        const x = 16 * Math.sin(t) ** 3;
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        return [x / 16, y / 16] as Pt;
      });
      for (let i = 0; i < 9; i++)
        decor.dots.push({ p: [rng.range(-0.6, 0.6), rng.range(-0.5, 0.5)], r: 0.06, color: '#fff3f6' });
      return { poly, fill: '#ff6b8b', decor };
    }
    case 'croissant': {
      const outer = arc(0, 0, 1, 1, Math.PI + 0.2, Math.PI * 2 - 0.2, 30);
      const inner = arc(0, 0.5, 1.2, 1.2, -0.62, -2.52, 30);
      for (let i = 1; i < 6; i++) {
        const a = Math.PI + 0.2 + (i / 6) * (Math.PI - 0.4);
        decor.strokes.push({
          pts: [
            [Math.cos(a) * 1.0, Math.sin(a) * 1.0],
            [Math.cos(a) * 0.75, 0.5 + Math.sin(a) * 1.05 - 0.05],
          ],
          color: '#b8702a',
          w: 0.04,
        });
      }
      return { poly: [...outer, ...inner], fill: '#eaa84e', decor };
    }
    case 'icecream': {
      const scoop = arc(0, -0.35, 0.6, 0.55, Math.PI - 0.5, Math.PI * 3 + 0.5 - Math.PI, 36);
      const poly: Pt[] = [...scoop, [0.05, 1.05]];
      decor.fills.push({
        pts: [
          [-0.53, -0.08],
          [0.53, -0.08],
          [0.05, 1.05],
        ],
        color: '#e3b36b',
      });
      for (let i = 0; i < 3; i++)
        decor.strokes.push({
          pts: [
            [-0.4 + i * 0.25, 0.0],
            [0.0 + i * 0.12, 0.7],
          ],
          color: '#b8803e',
          w: 0.03,
        });
      for (let i = 0; i < 7; i++)
        decor.dots.push({
          p: [rng.range(-0.45, 0.45), rng.range(-0.7, -0.2)],
          r: 0.035,
          color: rng.pick(['#3a86ff', '#ffd34d', '#2ec27e']),
        });
      return { poly, fill: '#ff9cc2', decor };
    }
    case 'cloud': {
      const ph = rng.range(0, 6.28);
      const poly: Pt[] = Array.from({ length: 72 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        const r = 1 + 0.15 * Math.sin(5 * a + ph) + 0.07 * Math.sin(2 * a + ph * 0.7);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.72] as Pt;
      });
      // Swirls of spun sugar.
      for (let i = 0; i < 5; i++) {
        const cx = rng.range(-0.5, 0.5);
        const cy = rng.range(-0.35, 0.35);
        decor.strokes.push({
          pts: arc(cx, cy, 0.28, 0.18, rng.range(0, 3), rng.range(3.5, 6), 14),
          color: '#ff9fcf',
          w: 0.04,
        });
      }
      return { poly, fill: '#ffc6e3', decor };
    }
    case 'star': {
      const poly: Pt[] = Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.46 : 1;
        return [Math.cos(a) * r, Math.sin(a) * r] as Pt;
      });
      for (let i = 0; i < 6; i++)
        decor.dots.push({ p: [rng.range(-0.3, 0.3), rng.range(-0.3, 0.3)], r: 0.05, color: '#8a5a2b' });
      return { poly, fill: '#f6c35c', decor };
    }
    case 'banana': {
      const n = 30;
      const top: Pt[] = [];
      const bottom: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const a = Math.PI / 2 + 0.95 - 1.9 * t;
        const w = 0.07 + 0.2 * Math.sin(Math.PI * t) * (0.8 + 0.4 * t);
        const cx = Math.cos(a) * 1.1;
        const cy = -0.75 + Math.sin(a) * 1.1;
        top.push([cx * (1 - w / 1.1), -0.75 + (cy + 0.75) * (1 - w / 1.1)]);
        bottom.push([cx * (1 + w / 1.1), -0.75 + (cy + 0.75) * (1 + w / 1.1)]);
      }
      decor.dots.push(
        { p: bottom[n]!, r: 0.06, color: '#6b4a20' },
        { p: bottom[0]!, r: 0.05, color: '#6b4a20' },
      );
      for (let i = 0; i < 5; i++) decor.dots.push({ p: bottom[5 + i * 4]!, r: 0.025, color: '#8a6a2a' });
      return { poly: [...top, ...bottom.reverse()], fill: '#ffd84a', decor };
    }
    case 'drumstick': {
      const meat = arc(-0.25, 0, 0.75, 0.58, 0.4, Math.PI * 2 - 0.4, 40);
      const poly: Pt[] = [
        ...meat,
        [0.55, -0.12],
        [0.82, -0.12],
        [0.9, -0.3],
        [1.06, -0.22],
        [1.0, 0],
        [1.06, 0.22],
        [0.9, 0.3],
        [0.82, 0.12],
        [0.55, 0.12],
      ];
      decor.fills.push({
        pts: [
          [0.42, -0.12],
          [0.82, -0.12],
          [0.9, -0.3],
          [1.06, -0.22],
          [1.0, 0],
          [1.06, 0.22],
          [0.9, 0.3],
          [0.82, 0.12],
          [0.42, 0.12],
        ],
        color: '#fff6e9',
      });
      for (let i = 0; i < 10; i++)
        decor.dots.push({ p: [rng.range(-0.8, 0.25), rng.range(-0.35, 0.35)], r: 0.05, color: '#b8611c' });
      return { poly, fill: '#e08a34', decor };
    }
    case 'island': {
      const terms = Array.from({ length: 4 }, (_, k) => ({
        f: k + 2,
        a: rng.range(0.05, 0.16),
        p: rng.range(0, 6.28),
      }));
      const poly: Pt[] = Array.from({ length: 80 }, (_, i) => {
        const a = (i / 80) * Math.PI * 2;
        const r = 1 + terms.reduce((s, t) => s + t.a * Math.sin(t.f * a + t.p), 0);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.8] as Pt;
      });
      decor.strokes.push({
        pts: poly.map(([x, y]) => [x * 0.86, y * 0.86] as Pt),
        color: '#f2dd9a',
        w: 0.08,
      });
      decor.dots.push({ p: [rng.range(-0.3, 0.3), rng.range(-0.2, 0.2)], r: 0.08, color: '#e5383b' });
      for (let i = 0; i < 5; i++)
        decor.dots.push({ p: [rng.range(-0.5, 0.5), rng.range(-0.4, 0.4)], r: 0.07, color: '#3d8a3a' });
      return { poly, fill: '#78c46c', decor };
    }
    case 'pizza': {
      const ph = rng.range(0, 6.28);
      const poly: Pt[] = Array.from({ length: 64 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        const r = 1 + 0.06 * Math.sin(3 * a + ph);
        return [Math.cos(a) * r, Math.sin(a) * r] as Pt;
      });
      decor.strokes.push({
        pts: [...poly, poly[0]!].map(([x, y]) => [x * 0.9, y * 0.9] as Pt),
        color: '#d9862f',
        w: 0.12,
      });
      return { poly, fill: '#ffd166', decor };
    }
  }
}

/** Bend, squash, rotate and recentre so no shape has an obvious line of symmetry. */
function warp(poly: Pt[], decor: Decor, toppings: Pt[], rng: SeededRng, strength: number) {
  const c = rng.range(-0.28, 0.28) * strength;
  const d = rng.range(-0.28, 0.28) * strength;
  const sx = 1 + rng.range(-0.18, 0.18) * strength;
  const sy = 1 + rng.range(-0.18, 0.18) * strength;
  const rot = rng.range(0, Math.PI * 2);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const f = ([x, y]: Pt): Pt => {
    const x1 = (x + c * y * y) * sx;
    const y1 = (y + d * x * x) * sy;
    return [x1 * cos - y1 * sin, x1 * sin + y1 * cos];
  };
  const p1 = poly.map(f);
  const [mx, my] = centroid(p1);
  const radius = Math.max(...p1.map(([x, y]) => Math.hypot(x - mx, y - my)));
  const g = (p: Pt): Pt => {
    const [x, y] = f(p);
    return [(x - mx) / radius, (y - my) / radius];
  };
  return {
    poly: poly.map(g),
    decor: {
      fills: decor.fills.map((q) => ({ ...q, pts: q.pts.map(g) })),
      dots: decor.dots.map((q) => ({ ...q, p: g(q.p), r: q.r / radius })),
      strokes: decor.strokes.map((q) => ({ ...q, pts: q.pts.map(g), w: q.w / radius })),
    },
    toppings: toppings.map(g),
  };
}

function inside(poly: readonly Pt[], [x, y]: Pt): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function makeShape(kind: ShapeKind, rng: SeededRng, toppingCount = 0): Shape {
  const base = baseShape(kind, rng);
  // Toppings: spread out inside the crust, in base coordinates.
  const tops: Pt[] = [];
  for (let tries = 0; tops.length < toppingCount && tries < 2000; tries++) {
    const p: Pt = [rng.range(-0.8, 0.8), rng.range(-0.8, 0.8)];
    if (Math.hypot(p[0], p[1]) > 0.78) continue;
    if (tops.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3)) continue;
    tops.push(p);
  }
  const w = warp(base.poly, base.decor, tops, rng, kind === 'pizza' ? 0.6 : 1);
  return {
    kind,
    name: SHAPE_NAMES[kind],
    poly: w.poly,
    fill: base.fill,
    decor: w.decor,
    toppings: w.toppings.filter((p) => inside(w.poly, p)),
  };
}

// ------------------------------------------------------------------ rounds and scoring

export type RoundType = 'half' | 'toppings' | 'quarters';

export interface RoundPlan {
  type: RoundType;
  shape: Shape;
  /** Wanted share of the smaller piece in % (50 = halves); quarters always 25 each. */
  split: number;
}

export interface Mods {
  spin: boolean;
  ghost: boolean;
  odd: boolean;
  quick: boolean;
}

export const CUT_KINDS: ShapeKind[] = [
  'fish',
  'heart',
  'croissant',
  'icecream',
  'cloud',
  'star',
  'banana',
  'drumstick',
  'island',
];

export function turnSeconds(type: RoundType, mods: Pick<Mods, 'quick'>): number {
  const base = type === 'quarters' ? 14 : 10;
  return mods.quick ? Math.round(base * 0.45) : base;
}

export const cutsNeeded = (type: RoundType) => (type === 'quarters' ? 2 : 1);

export function makePlans(
  rng: SeededRng,
  rounds: number,
  setting: string,
  mods: Pick<Mods, 'odd'>,
): RoundPlan[] {
  const kinds = rng.shuffle(CUT_KINDS);
  const plans: RoundPlan[] = [];
  for (let r = 0; r < rounds; r++) {
    let type: RoundType = 'half';
    if (setting === 'mix') type = r % 4 === 2 ? 'toppings' : r % 4 === 3 ? 'quarters' : 'half';
    const shape =
      type === 'toppings'
        ? makeShape('pizza', rng, rng.pick([6, 8, 10]))
        : makeShape(kinds[r % kinds.length]!, rng);
    // Keep an even number of toppings so a fair share is possible.
    if (shape.toppings.length % 2) shape.toppings.pop();
    const split = mods.odd && type === 'half' ? rng.pick([25, 30, 35, 40]) : 50;
    plans.push({ type, shape, split });
  }
  return plans;
}

export interface CutScore {
  /** Share of each piece in %, largest first. */
  shares: number[];
  /** Error in percentage points (0 = perfect). */
  error: number;
  /** Toppings on each side (toppings rounds). */
  toppings: [number, number] | null;
  perfect: boolean;
  points: number;
  cut: boolean;
}

function tier(error: number): number {
  if (error <= 0.5) return 10;
  if (error <= 1) return 8;
  if (error <= 2) return 6;
  if (error <= 4) return 4;
  if (error <= 7) return 2;
  if (error <= 12) return 1;
  return 0;
}

export function scoreCut(plan: RoundPlan, lines: readonly Line[]): CutScore {
  const need = cutsNeeded(plan.type);
  if (lines.length < need)
    return { shares: [100], error: 50, toppings: null, perfect: false, points: 0, cut: false };
  const s = shares(plan.shape.poly, lines);
  let error: number;
  if (plan.type === 'quarters') {
    error = s.reduce((acc, v) => acc + Math.abs(v - 25), 0) / 2;
  } else {
    const small = Math.min(s[0]!, s[1]!);
    error = Math.abs(small - plan.split);
  }
  let points = tier(error);
  let toppings: [number, number] | null = null;
  if (plan.type === 'toppings') {
    const left = plan.shape.toppings.filter((p) => side(lines[0]!, p) > 0).length;
    toppings = [left, plan.shape.toppings.length - left];
    points = Math.max(0, points - 3 * Math.abs(toppings[0] - toppings[1]));
  }
  const perfect = points === 10;
  return { shares: [...s].sort((a, b) => b - a), error, toppings, perfect, points, cut: true };
}

/** +2 to the most accurate player(s) of a round when 2+ played. */
export function roundBonus(scores: Readonly<Record<string, CutScore>>): Record<string, number> {
  const ids = Object.keys(scores);
  const out: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  if (ids.length < 2) return out;
  const cut = ids.filter((id) => scores[id]!.cut && scores[id]!.points > 0);
  if (!cut.length) return out;
  const best = Math.max(...cut.map((id) => scores[id]!.points * 1000 - scores[id]!.error));
  for (const id of cut) if (scores[id]!.points * 1000 - scores[id]!.error === best) out[id] = 2;
  return out;
}

export function buildResult(totals: Readonly<Record<string, number>>, perfects: number): GameResult {
  return resultFromScores({ ...totals }, { scoreUnit: 'points', stats: { perfects } });
}

/** Turn a screen-space cut into shape space, for a shape drawn at centre c, scale s, rotated by rot. */
export function toShapeSpace(p: Pt, c: Pt, s: number, rot: number): Pt {
  const x = (p[0] - c[0]) / s;
  const y = (p[1] - c[1]) / s;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  return [x * cos - y * sin, x * sin + y * cos];
}
