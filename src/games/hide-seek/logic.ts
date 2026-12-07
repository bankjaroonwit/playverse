import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';

/**
 * Hide and Seek: pure rules (unit-tested). See README.md.
 *
 * The scene is a world WORLD_W × WORLD_H seen from above at a slant: every prop stands on
 * a footprint point (x, y) and is drawn upwards from it, back to front by y. So a prop
 * lower on the screen covers whatever stands behind it, and the hider can tuck the item
 * behind things, as long as enough of it still shows.
 */

export const WORLD_W = 400;
export const WORLD_H = 600;
/** The back wall / sky band: nothing stands above this line. */
export const BACK_Y = 150;

export type Theme = 'market' | 'room';
export const THEMES: readonly Theme[] = ['market', 'room'];

export type PropKind =
  // night market
  | 'stall'
  | 'cart'
  | 'umbrella'
  | 'rack'
  | 'crate'
  | 'fruitcrate'
  | 'basket'
  | 'person'
  | 'stool'
  | 'sign'
  | 'bucket'
  | 'bags'
  | 'pot'
  // night market litter
  | 'cup'
  | 'bottle'
  | 'fruit'
  | 'can'
  | 'paper'
  | 'skewer'
  // bedroom
  | 'bed'
  | 'wardrobe'
  | 'desk'
  | 'shelf'
  | 'chair'
  | 'pillow'
  | 'clothes'
  | 'box'
  | 'books'
  | 'lamp'
  | 'plant'
  | 'ball'
  | 'shoes'
  | 'hamper'
  | 'guitar'
  // bedroom litter
  | 'mug'
  | 'pen'
  | 'block'
  | 'teddy'
  | 'phone'
  | 'toycar'
  | 'yarn'
  // a copy of the hidden item in another colour
  | 'decoy';

interface PropSpec {
  w: number;
  h: number;
  /** The part of the box that really blocks the view: inset on each side and at the top (0–1). */
  solid: [x: number, top: number];
}

/** The item's box (world units): it stands on (x, y) like a prop. */
export const ITEM_W = 26;
export const ITEM_H = 22;

export const PROP_SPECS: Record<PropKind, PropSpec> = {
  stall: { w: 150, h: 118, solid: [0.02, 0.35] },
  cart: { w: 84, h: 72, solid: [0.05, 0.3] },
  umbrella: { w: 110, h: 118, solid: [0.42, 0.55] },
  rack: { w: 64, h: 76, solid: [0.08, 0.2] },
  crate: { w: 42, h: 34, solid: [0.04, 0.05] },
  fruitcrate: { w: 44, h: 36, solid: [0.04, 0.2] },
  basket: { w: 40, h: 26, solid: [0.08, 0.2] },
  person: { w: 26, h: 58, solid: [0.22, 0.05] },
  stool: { w: 26, h: 24, solid: [0.15, 0.15] },
  sign: { w: 36, h: 46, solid: [0.1, 0.05] },
  bucket: { w: 26, h: 28, solid: [0.1, 0.1] },
  bags: { w: 36, h: 30, solid: [0.1, 0.2] },
  pot: { w: 30, h: 44, solid: [0.2, 0.3] },
  cup: { w: 12, h: 15, solid: [0.15, 0.1] },
  bottle: { w: 9, h: 22, solid: [0.15, 0.2] },
  fruit: { w: 12, h: 11, solid: [0.1, 0.1] },
  can: { w: 10, h: 14, solid: [0.1, 0.1] },
  paper: { w: 18, h: 8, solid: [0.1, 0.2] },
  skewer: { w: 20, h: 6, solid: [0.3, 0.3] },
  bed: { w: 176, h: 84, solid: [0.02, 0.15] },
  wardrobe: { w: 96, h: 150, solid: [0.03, 0.03] },
  desk: { w: 124, h: 76, solid: [0.03, 0.12] },
  shelf: { w: 70, h: 112, solid: [0.04, 0.04] },
  chair: { w: 42, h: 60, solid: [0.12, 0.1] },
  pillow: { w: 44, h: 20, solid: [0.08, 0.15] },
  clothes: { w: 54, h: 22, solid: [0.08, 0.25] },
  box: { w: 42, h: 38, solid: [0.04, 0.05] },
  books: { w: 32, h: 32, solid: [0.1, 0.1] },
  lamp: { w: 26, h: 66, solid: [0.35, 0.1] },
  plant: { w: 32, h: 48, solid: [0.2, 0.3] },
  ball: { w: 24, h: 24, solid: [0.1, 0.1] },
  shoes: { w: 32, h: 14, solid: [0.08, 0.2] },
  hamper: { w: 40, h: 42, solid: [0.06, 0.1] },
  guitar: { w: 32, h: 72, solid: [0.25, 0.1] },
  mug: { w: 13, h: 13, solid: [0.1, 0.1] },
  pen: { w: 18, h: 5, solid: [0.1, 0.2] },
  block: { w: 11, h: 11, solid: [0.05, 0.05] },
  teddy: { w: 20, h: 22, solid: [0.15, 0.1] },
  phone: { w: 11, h: 17, solid: [0.1, 0.05] },
  toycar: { w: 20, h: 11, solid: [0.08, 0.2] },
  yarn: { w: 13, h: 13, solid: [0.1, 0.1] },
  decoy: { w: ITEM_W, h: ITEM_H, solid: [0.25, 0.3] },
};

interface ThemeSpec {
  /** Big pieces stood along the back. */
  back: PropKind[];
  /** Big pieces dotted round the floor. */
  big: PropKind[];
  small: PropKind[];
  /** Little things scattered everywhere (they make the scene busy). */
  litter: PropKind[];
  palette: string[];
}

export const THEME_SPECS: Record<Theme, ThemeSpec> = {
  market: {
    back: ['stall', 'stall', 'cart', 'rack'],
    big: ['umbrella', 'cart', 'umbrella', 'rack'],
    small: [
      'crate',
      'fruitcrate',
      'basket',
      'person',
      'person',
      'stool',
      'sign',
      'bucket',
      'bags',
      'pot',
      'fruitcrate',
      'stool',
    ],
    litter: ['cup', 'bottle', 'fruit', 'fruit', 'can', 'paper', 'skewer', 'cup'],
    palette: ['#e8467c', '#3a86ff', '#2ec27e', '#ff8a3d', '#ffc94a', '#b388ff', '#5ad1a8', '#ff5d73'],
  },
  room: {
    back: ['wardrobe', 'shelf', 'desk', 'bed'],
    big: ['desk', 'hamper', 'shelf'],
    small: [
      'chair',
      'pillow',
      'clothes',
      'box',
      'books',
      'lamp',
      'plant',
      'ball',
      'shoes',
      'hamper',
      'guitar',
      'clothes',
      'books',
      'pillow',
    ],
    litter: ['mug', 'pen', 'block', 'block', 'teddy', 'phone', 'toycar', 'yarn', 'pen'],
    palette: ['#7aa7ff', '#ff8fab', '#ffd166', '#8bd3a8', '#c3a6ff', '#ff9f68', '#9ad1f5', '#f4a3c4'],
  },
};

/* ───────────────────────── The hidden item ───────────────────────── */

export type ItemKind = 'duck' | 'key' | 'cat' | 'slipper' | 'sock';
export const ITEMS: readonly ItemKind[] = ['duck', 'key', 'cat', 'slipper', 'sock'];

/**
 * Colours each item comes in. Decoys (same shape) take some of them; the hider picks one
 * of the rest, so the real one only differs from the fakes by colour.
 */
export const ITEM_COLORS: Record<ItemKind, string[]> = {
  duck: ['#ffd21f', '#ff8fab', '#7ec8ff', '#8be38b', '#ffffff', '#ff9f43'],
  key: ['#e0a800', '#b8bec8', '#c8743a', '#ff6b8b', '#4fb3ff', '#7bd389'],
  cat: ['#f0a34a', '#9a9aa8', '#3b3448', '#f5efe6', '#c98a5a', '#ffd166'],
  slipper: ['#3a86ff', '#ff4d8d', '#2ec27e', '#ffc94a', '#9b5de5', '#ff8a3d'],
  sock: ['#ffffff', '#ff8fab', '#ffd166', '#8bd3a8', '#9ad1f5', '#c3a6ff'],
};

/** How many fake copies of the item hide in the scene. */
export const DECOYS = 6;

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  color: string;
  /** Second colour for details. */
  accent: string;
  flip: boolean;
  /** For a decoy: which item it copies, and its angle. */
  item?: ItemKind;
  angle?: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function propBox(p: Pick<Prop, 'kind' | 'x' | 'y'>): Box {
  const s = PROP_SPECS[p.kind];
  return { x0: p.x - s.w / 2, y0: p.y - s.h, x1: p.x + s.w / 2, y1: p.y };
}

/** The part of a prop that hides what stands behind it. */
export function solidBox(p: Pick<Prop, 'kind' | 'x' | 'y'>): Box {
  const s = PROP_SPECS[p.kind];
  const b = propBox(p);
  const dx = s.w * s.solid[0];
  return { x0: b.x0 + dx, y0: b.y0 + s.h * s.solid[1], x1: b.x1 - dx, y1: b.y1 };
}

const overlaps = (a: Box, b: Box, pad = 0) =>
  a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;

/**
 * A seeded clutter of props for one turn, sorted back to front: big pieces, small clutter,
 * scattered litter (partly in the item's colours, so it blends in) and fake copies of the
 * item in other colours.
 */
export function generateScene(rng: SeededRng, theme: Theme, item: ItemKind): Prop[] {
  const spec = THEME_SPECS[theme];
  const props: Prop[] = [];
  const itemColors = ITEM_COLORS[item];
  const decoyColors = rng.shuffle(itemColors.slice(1)).slice(0, 3);
  const colour = () => rng.pick(spec.palette);
  const add = (kind: PropKind, x: number, y: number, extra: Partial<Prop> = {}) =>
    props.push({ kind, x, y, color: colour(), accent: colour(), flip: rng.chance(0.5), ...extra });
  const footOf = (kind: PropKind, x: number, y: number): Box => {
    const s = PROP_SPECS[kind];
    return { x0: x - s.w / 2, y0: y - Math.min(26, s.h * 0.45), x1: x + s.w / 2, y1: y };
  };
  const fits = (kind: PropKind, x: number, y: number, pad: number) => {
    const b = propBox({ kind, x, y });
    if (b.x0 < 2 || b.x1 > WORLD_W - 2 || y > WORLD_H - 6 || y < BACK_Y + 10) return false;
    // Footprints keep apart; tops may overlap things behind (that is the point).
    const foot = footOf(kind, x, y);
    return props.every((p) => !overlaps(foot, footOf(p.kind, p.x, p.y), pad));
  };
  const scatter = (
    kinds: readonly PropKind[],
    count: number,
    pad: number,
    tries: number,
    extra?: () => Partial<Prop>,
  ) => {
    for (let i = 0, placed = 0; i < tries && placed < count; i++) {
      const kind = rng.pick(kinds);
      const w = PROP_SPECS[kind].w;
      const px = rng.range(w / 2 + 3, WORLD_W - w / 2 - 3);
      const py = rng.range(BACK_Y + 30, WORLD_H - 8);
      if (fits(kind, px, py, pad)) {
        add(kind, px, py, extra?.());
        placed++;
      }
    }
  };

  // Back row: big pieces side by side just in front of the wall.
  let x = 4;
  for (const kind of rng.shuffle(spec.back)) {
    const w = PROP_SPECS[kind].w;
    if (x + w > WORLD_W - 2) continue;
    add(kind, x + w / 2, BACK_Y + 24 + rng.int(0, 10));
    x += w + rng.int(2, 12);
  }
  // A couple of big pieces on the floor.
  // (never the same kind as something along the back, so no room gets two desks)
  for (let i = 0, placed = 0, used = new Set<PropKind>(props.map((p) => p.kind)); i < 80 && placed < 2; i++) {
    const kind = rng.pick(spec.big);
    if (used.has(kind)) continue;
    const w = PROP_SPECS[kind].w;
    const px = rng.range(w / 2 + 4, WORLD_W - w / 2 - 4);
    const py = rng.range(BACK_Y + 150, WORLD_H - 40);
    if (fits(kind, px, py, 10)) {
      add(kind, px, py);
      used.add(kind);
      placed++;
    }
  }
  scatter(spec.small, 46, 2, 1500);
  // Fake copies of the item, in colours the real one won't have.
  scatter(['decoy'], DECOYS, 0, 600, () => ({
    item,
    color: rng.pick(decoyColors),
    angle: rng.pick(ANGLES),
  }));
  // Litter everywhere; a third of it in the item's colours so the real one blends in.
  scatter(spec.litter, 60, -1, 2500, () =>
    rng.chance(0.35) ? { color: rng.pick(itemColors), accent: rng.pick(itemColors) } : {},
  );
  return props.sort((a, b) => a.y - b.y);
}

/** Colours the hider may give the item: every colour no decoy wears. */
export function hiderColors(props: readonly Prop[], item: ItemKind): string[] {
  const taken = new Set(props.filter((p) => p.kind === 'decoy').map((p) => p.color));
  const free = ITEM_COLORS[item].filter((c) => !taken.has(c));
  return free.length ? free : [ITEM_COLORS[item][0]!];
}

/** Angles the hider can turn the item to. */
export const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

export interface Placement {
  x: number;
  y: number;
  angle: number;
  color: string;
}

export function itemBox(p: Pick<Placement, 'x' | 'y'>): Box {
  return { x0: p.x - ITEM_W / 2, y0: p.y - ITEM_H, x1: p.x + ITEM_W / 2, y1: p.y };
}

export const itemCenter = (p: Pick<Placement, 'x' | 'y'>) => ({ x: p.x, y: p.y - ITEM_H / 2 });

/** Keep the item on the floor and inside the picture. */
export function clampPlacement(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(WORLD_W - ITEM_W / 2 - 2, Math.max(ITEM_W / 2 + 2, x)),
    y: Math.min(WORLD_H - 4, Math.max(BACK_Y + ITEM_H, y)),
  };
}

/**
 * How much of the item shows (0–1), sampling a grid over its box against the solid part
 * of every prop drawn in front of it (standing lower on the screen).
 */
export function visibleFraction(props: readonly Prop[], p: Pick<Placement, 'x' | 'y'>): number {
  const b = itemBox(p);
  const front = props.filter((q) => q.y > p.y).map(solidBox);
  const N = 7;
  let seen = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = b.x0 + ((i + 0.5) / N) * (b.x1 - b.x0);
      const y = b.y0 + ((j + 0.5) / N) * (b.y1 - b.y0);
      if (!front.some((f) => x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1)) seen++;
    }
  }
  return seen / (N * N);
}

/** The hider must leave at least this much showing. */
export const MIN_VISIBLE = 0.35;

/** A random fair starting spot for the hider (fully in view). */
export function startPlacement(rng: SeededRng, props: readonly Prop[], item: ItemKind): Placement {
  const color = hiderColors(props, item)[0]!;
  for (let i = 0; i < 200; i++) {
    const { x, y } = clampPlacement(rng.range(30, WORLD_W - 30), rng.range(BACK_Y + 60, WORLD_H - 20));
    if (visibleFraction(props, { x, y }) >= 0.99) return { x, y, angle: 0, color };
  }
  return { x: WORLD_W / 2, y: WORLD_H - 10, angle: 0, color };
}

/** Taps within this distance (world units) of the item's centre find it. */
export const HIT_RADIUS = 22;

export function isHit(p: Pick<Placement, 'x' | 'y'>, tap: { x: number; y: number }): boolean {
  const c = itemCenter(p);
  return Math.hypot(tap.x - c.x, tap.y - c.y) <= HIT_RADIUS;
}

/* ───────────────────────── Turns and points ───────────────────────── */

/** Turn k: everyone hides once a round, for the next player in order to find. */
export function turnPlayers(k: number, n: number): { hider: number; seeker: number } {
  const hider = k % n;
  return { hider, seeker: (hider + 1) % n };
}

/** Seconds lost for each wrong tap. */
export const MISS_PENALTY_MS = 3000;

/**
 * Found: the seeker scores 10 plus every whole second left, the hider one point per
 * second it took. Not found: the hider scores the whole time plus 10.
 */
export function turnPoints(
  found: boolean,
  elapsedMs: number,
  limitMs: number,
): { seeker: number; hider: number } {
  const used = Math.max(0, Math.min(limitMs, elapsedMs));
  if (!found) return { seeker: 0, hider: Math.round(limitMs / 1000) + 10 };
  return { seeker: 10 + Math.ceil((limitMs - used) / 1000), hider: Math.floor(used / 1000) };
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  found: number,
  turns: number,
): GameResult {
  return resultFromScores(totals, { scoreUnit: 'points', stats: { found, turns } });
}
