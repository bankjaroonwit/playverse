import type { SeededRng } from '@/core/services';
import { COLOR_NAMES, type Family, type Shade } from './names';

/**
 * Mix It Right rules (pure, unit-tested). See README.md.
 *
 * Paint mixes like real pigment, not like light: each paint absorbs part of the
 * spectrum, approximated per RGB channel with a single-constant Kubelka–Munk model.
 * That is what makes blue + yellow give green instead of grey.
 */
export type PaintId = 'red' | 'yellow' | 'blue' | 'white' | 'black';
export type Rgb = [number, number, number];
export type Amounts = Record<PaintId, number>;

export const PAINT_IDS: readonly PaintId[] = ['red', 'yellow', 'blue', 'white', 'black'];

/** Linear reflectance of each pure paint, per channel (0–1). */
const REFLECTANCE: Record<PaintId, Rgb> = {
  red: [0.8, 0.07, 0.18],
  yellow: [0.92, 0.75, 0.035],
  blue: [0.05, 0.16, 0.62],
  white: [0.96, 0.96, 0.96],
  black: [0.02, 0.02, 0.022],
};

export const EMPTY: Amounts = { red: 0, yellow: 0, blue: 0, white: 0, black: 0 };

/** Paint per tap, and per second while a bottle is held down (ml). */
export const TAP_ML = 0.25;
export const POUR_ML_PER_S = 2;

const ks = (r: number) => ((1 - r) * (1 - r)) / (2 * r);
const fromKs = (k: number) => 1 + k - Math.sqrt(k * k + 2 * k);

const toSrgb = (c: number) => {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
};
const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

export function totalMl(a: Amounts): number {
  return PAINT_IDS.reduce((sum, id) => sum + a[id], 0);
}

/** The colour (sRGB 0–255) a bucket of paint turns into once mixed; null when empty. */
export function mixColor(a: Amounts): Rgb | null {
  const total = totalMl(a);
  if (total <= 0) return null;
  const out = [0, 0, 0].map((_, ch) => {
    let k = 0;
    for (const id of PAINT_IDS) k += (a[id] / total) * ks(REFLECTANCE[id][ch]!);
    return toSrgb(fromKs(k));
  });
  return out as Rgb;
}

export function paintColor(id: PaintId): Rgb {
  return mixColor({ ...EMPTY, [id]: 1 })!;
}

export const hex = ([r, g, b]: Rgb) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

// ---- Colour difference (CIEDE2000) ----

export function toLab([r, g, b]: Rgb): Rgb {
  const R = toLinear(r);
  const G = toLinear(g);
  const B = toLinear(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function deltaE2000(c1: Rgb, c2: Rgb): number {
  const [L1, a1, b1] = toLab(c1);
  const [L2, a2, b2] = toLab(c2);
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cbar ** 7 / (Cbar ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const h1p = (deg(Math.atan2(b1, a1p)) + 360) % 360;
  const h2p = (deg(Math.atan2(b2, a2p)) + 360) % 360;
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));
  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hbp += h1p + h2p < 360 ? 360 : -360;
    hbp /= 2;
  }
  const T =
    1 -
    0.17 * Math.cos(rad(hbp - 30)) +
    0.24 * Math.cos(rad(2 * hbp)) +
    0.32 * Math.cos(rad(3 * hbp + 6)) -
    0.2 * Math.cos(rad(4 * hbp - 63));
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

// ---- Scoring ----

/** Each unit of colour difference costs 2.5 % (ΔE 2 ≈ 95 %, ΔE 10 = 75 %, ΔE 40+ = 0). */
export const PCT_PER_DELTA = 2.5;

/** How close a mix is to the target, 0–100 with one decimal. An empty bucket scores 0. */
export function matchPercent(target: Rgb, mix: Rgb | null): number {
  if (!mix) return 0;
  const pct = 100 - PCT_PER_DELTA * deltaE2000(target, mix);
  return Math.round(Math.max(0, Math.min(100, pct)) * 10) / 10;
}

export type Grade = 'perfect' | 'great' | 'good' | 'close' | 'off';

export function gradeFor(pct: number): Grade {
  if (pct >= 97) return 'perfect';
  if (pct >= 92) return 'great';
  if (pct >= 85) return 'good';
  if (pct >= 70) return 'close';
  return 'off';
}

/** Stars on the result card: 65 % earns one, 85 % two, 95 % three. */
export function starsFor(pct: number): number {
  return pct >= 95 ? 3 : pct >= 85 ? 2 : pct >= 65 ? 1 : 0;
}

const BONUS: Record<Grade, number> = { perfect: 50, great: 20, good: 0, close: 0, off: 0 };

/** Points for one colour: the match percent (rounded down) plus a bonus for a near-perfect mix. */
export function pointsFor(pct: number): number {
  return Math.floor(pct) + BONUS[gradeFor(pct)];
}

// ---- Targets ----

export interface Target {
  rgb: Rgb;
  name: { th: string; en: string };
}

export { type Family, type Shade };

/** The colour group a colour belongs to (by hue, with greys, browns and pinks split out). */
export function familyOf(rgb: Rgb): Family {
  const [L, a, b] = toLab(rgb);
  const C = Math.hypot(a, b);
  const h = (deg(Math.atan2(b, a)) + 360) % 360;
  if (C < 12) return 'grey';
  if (h >= 20 && h < 85 && L < 52) return 'brown';
  if (h >= 25 && h < 90 && C < 40 && L < 72) return 'brown';
  if ((h >= 345 || h < 40) && L > 68) return 'pink';
  if (h < 40 || h >= 345) return 'red';
  if (h < 70) return 'orange';
  if (h < 105) return 'yellow';
  if (h < 165) return 'green';
  if (h < 215) return 'teal';
  if (h < 290) return 'blue';
  if (h < 330) return 'purple';
  return 'pink';
}

/** Lightness cut-offs [light above, dark below] where the default (72, 44) leaves a shade empty. */
const CUTS: Partial<Record<Family, [number, number]>> = {
  red: [58, 40],
  orange: [70, 58],
  brown: [50, 37],
  grey: [55, 38],
  teal: [64, 44],
  purple: [62, 36],
};

/** Light, mid or dark within a group (yellow is naturally very light, so it gets its own cut-offs). */
export function shadeOf(rgb: Rgb, family: Family = familyOf(rgb)): Shade {
  const [L, a, b] = toLab(rgb);
  const C = Math.hypot(a, b);
  if (family === 'yellow') return L > 84 && C < 60 ? 'light' : L < 72 ? 'dark' : 'mid';
  const [light, dark] = CUTS[family] ?? [72, 44];
  return L > light ? 'light' : L < dark ? 'dark' : 'mid';
}

const FAMILIES = Object.keys(COLOR_NAMES) as Family[];
const SHADES: Shade[] = ['light', 'mid', 'dark'];
const quarter = (rng: SeededRng, min: number, max: number) => rng.int(min * 4, max * 4) / 4;

/** A random recipe a player could pour (in tap-sized steps); the target is its mixed colour. */
export function randomRecipe(rng: SeededRng): Amounts {
  const a: Amounts = { ...EMPTY };
  const roll = rng.next();
  const k = roll < 0.06 ? 0 : roll < 0.48 ? 1 : roll < 0.86 ? 2 : 3;
  for (const id of rng.shuffle(['red', 'yellow', 'blue'] as const).slice(0, k)) a[id] = quarter(rng, 0.25, 4);
  if (k === 0 || rng.chance(0.5)) a.white = quarter(rng, 0.25, 6);
  if (k === 0 || rng.chance(0.3)) a.black = quarter(rng, 0.25, 1.5);
  return a;
}

/**
 * `count` targets for one game. Each one first picks a colour group and shade
 * (groups spread evenly, no group twice in a game while others are left, greys
 * rarer), then looks for a pourable recipe that lands there, at least ΔE 15 away
 * from the others. Names come from that group and shade, preferring ones not in
 * `recentNames` (Thai names from earlier games, oldest first).
 */
export function makeTargets(rng: SeededRng, count: number, recentNames: readonly string[] = []): Target[] {
  const out: Target[] = [];
  const usedFamilies = new Set<Family>();
  const usedNames = new Set<string>();
  const recentAge = new Map(recentNames.map((n, i) => [n, i]));

  const tryBucket = (family: Family, shade: Shade): boolean => {
    for (let i = 0; i < 260; i++) {
      const rgb = mixColor(randomRecipe(rng))!;
      if (familyOf(rgb) !== family || shadeOf(rgb, family) !== shade) continue;
      if (out.some((t) => deltaE2000(t.rgb, rgb) < 15)) continue;
      const names = COLOR_NAMES[family][shade].filter(([th]) => !usedNames.has(th));
      if (names.length === 0) return false;
      const fresh = names.filter(([th]) => !recentAge.has(th));
      const [th, en] = fresh.length
        ? rng.pick(fresh)
        : names.slice().sort((x, y) => recentAge.get(x[0])! - recentAge.get(y[0])!)[0]!;
      usedNames.add(th);
      usedFamilies.add(family);
      out.push({ rgb, name: { th, en } });
      return true;
    }
    return false;
  };

  for (let attempt = 0; out.length < count && attempt < count * 12; attempt++) {
    const open = FAMILIES.filter((f) => !usedFamilies.has(f));
    const pool = open.length ? open : FAMILIES;
    // Greys are the least fun to chase: half as likely as any other group.
    const weighted = pool.flatMap((f) => (f === 'grey' ? [f] : [f, f]));
    const family = rng.pick(weighted);
    tryBucket(family, rng.pick(SHADES));
  }
  return out;
}
