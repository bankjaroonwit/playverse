import type { SeededRng } from '@/core/services';

/** Directions light travels: 0 up, 1 right, 2 down, 3 left. */
export type Dir = 0 | 1 | 2 | 3;
/** Light is a set of primaries: red 1, green 2, blue 4. */
export const PRIMARIES = [1, 2, 4] as const;
export const LIGHT: Record<number, string> = { 1: '#ff3b4e', 2: '#2bff6a', 4: '#3f8cff' };
/** 0 leans like "/", 1 leans like "\". */
export type Lean = 0 | 1;
export type Difficulty = 'easy' | 'normal' | 'hard';

export type Piece =
  | { kind: 'wall' }
  | { kind: 'emitter'; dir: Dir; color: number }
  /** Lit only by exactly these primaries: no fewer, no extra. */
  | { kind: 'target'; need: number }
  /** A mirror glued to the board. */
  | { kind: 'mirror'; lean: Lean }
  /** Half the light goes through, half bounces. */
  | { kind: 'splitter'; lean: Lean };

export interface Level {
  cols: number;
  rows: number;
  pieces: Readonly<Record<number, Piece>>;
  /** How many mirrors the player gets. */
  mirrors: number;
  /** One way to place them all that lights every target. */
  solution: Readonly<Record<number, Lean>>;
}
export type Placed = Readonly<Record<number, Lean>>;

const BOUNCE: Record<Lean, readonly [Dir, Dir, Dir, Dir]> = { 0: [1, 0, 3, 2], 1: [3, 2, 1, 0] };
export const bounce = (dir: Dir, lean: Lean): Dir => BOUNCE[lean][dir];
export const STEP: Record<Dir, readonly [number, number]> = { 0: [0, -1], 1: [1, 0], 2: [0, 1], 3: [-1, 0] };

/** A straight stretch of light in cells; (x, y) are cell centres, whole numbers and halves. */
export interface Ray {
  color: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
export interface Light {
  rays: Ray[];
  /** What each target receives. */
  got: Record<number, number>;
  /** Mirrors and splitters that light touches. */
  hit: Set<number>;
  /** Empty cells light passes through. */
  passed: Set<number>;
  /** Free cells on the last stretch of each beam, after its last bounce. */
  tails: { color: number; cells: number[] }[];
  /** Every target gets exactly what it needs. */
  solved: boolean;
}

export function shine(
  level: Pick<Level, 'cols' | 'rows' | 'pieces'>,
  placed: Placed,
  blocked: number | null = null,
): Light {
  const { cols, rows, pieces } = level;
  const rays: Ray[] = [];
  const got: Record<number, number> = {};
  const hit = new Set<number>();
  const passed = new Set<number>();
  const tails: Light['tails'] = [];
  const seen = new Set<number>();
  const queue: { i: number; dir: Dir; color: number }[] = [];
  let targets = 0;
  for (const key in pieces) {
    const p = pieces[key]!;
    if (p.kind === 'emitter') queue.push({ i: Number(key), dir: p.dir, color: p.color });
    else if (p.kind === 'target') targets++;
  }

  for (let q = 0; q < queue.length; q++) {
    const { i, dir, color } = queue[q]!;
    const [dx, dy] = STEP[dir];
    const x1 = i % cols;
    const y1 = Math.floor(i / cols);
    let x = x1;
    let y = y1;
    const cells: number[] = [];
    let ends = true;
    let to = 0.5; // how far into the last cell the ray reaches, from its centre
    for (;;) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) break;
      const at = ny * cols + nx;
      const piece = pieces[at];
      if (piece?.kind === 'wall' || piece?.kind === 'emitter') break;
      x = nx;
      y = ny;
      if (at === blocked) {
        to = 0;
        break;
      }
      if (piece?.kind === 'target') {
        got[at] = (got[at] ?? 0) | color;
        to = 0;
        break;
      }
      const lean = piece ? piece.lean : placed[at];
      if (lean === undefined) {
        passed.add(at);
        cells.push(at);
        continue;
      }
      hit.add(at);
      to = 0;
      ends = false;
      const next = [bounce(dir, lean)];
      if (piece?.kind === 'splitter') next.push(dir);
      for (const d of next) {
        // The same light leaving the same mirror the same way: a loop.
        const key = (at * 4 + d) * 8 + color;
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ i: at, dir: d, color });
      }
      break;
    }
    rays.push({ color, x1, y1, x2: x + dx * to, y2: y + dy * to });
    if (ends) tails.push({ color, cells });
  }

  let lit = 0;
  for (const key in got) {
    const p = pieces[key]!;
    if (p.kind === 'target' && p.need === got[key]) lit++;
  }
  return { rays, got, hit, passed, tails, solved: targets > 0 && lit === targets };
}

export interface Spec {
  colors: number;
  mirrors: number;
  splitters: number;
  /** At least one target needs two colours at once. */
  mix: boolean;
  walls: number;
}

const SPECS: Record<Difficulty, readonly Spec[]> = {
  easy: [
    { colors: 1, mirrors: 2, splitters: 0, mix: false, walls: 3 },
    { colors: 1, mirrors: 3, splitters: 0, mix: false, walls: 4 },
    { colors: 2, mirrors: 3, splitters: 0, mix: false, walls: 4 },
    { colors: 2, mirrors: 3, splitters: 0, mix: true, walls: 4 },
    { colors: 2, mirrors: 4, splitters: 0, mix: false, walls: 5 },
    { colors: 2, mirrors: 4, splitters: 0, mix: true, walls: 5 },
  ],
  normal: [
    { colors: 2, mirrors: 3, splitters: 0, mix: false, walls: 4 },
    { colors: 2, mirrors: 4, splitters: 0, mix: true, walls: 5 },
    { colors: 2, mirrors: 4, splitters: 1, mix: false, walls: 5 },
    { colors: 3, mirrors: 5, splitters: 0, mix: true, walls: 5 },
    { colors: 3, mirrors: 5, splitters: 1, mix: false, walls: 6 },
    { colors: 3, mirrors: 6, splitters: 1, mix: true, walls: 6 },
  ],
  hard: [
    { colors: 2, mirrors: 5, splitters: 1, mix: true, walls: 5 },
    { colors: 3, mirrors: 5, splitters: 1, mix: true, walls: 6 },
    { colors: 3, mirrors: 6, splitters: 1, mix: true, walls: 6 },
    { colors: 3, mirrors: 7, splitters: 1, mix: true, walls: 7 },
  ],
};

/** What stage `n` (from 0) holds; the half-screen board gets a little less of everything. */
export function specFor(difficulty: Difficulty, n: number, small: boolean): Spec {
  const list = SPECS[difficulty];
  const s = list[Math.min(n, list.length - 1)]!;
  return small
    ? { ...s, colors: Math.min(2, s.colors), mirrors: Math.min(5, s.mirrors), walls: Math.min(3, s.walls) }
    : s;
}

type Draft = Pick<Level, 'cols' | 'rows'> & { pieces: Record<number, Piece> };

/** Build a level by letting light run and bending it, so a solution is known from the start. */
function attempt(rng: SeededRng, cols: number, rows: number, spec: Spec): Level | null {
  const draft: Draft = { cols, rows, pieces: {} };
  const count = cols * rows;
  const colors = rng.shuffle(PRIMARIES).slice(0, spec.colors);
  for (const color of colors) {
    const dir = rng.int(0, 3) as Dir;
    const x = dir === 1 ? 0 : dir === 3 ? cols - 1 : rng.int(0, cols - 1);
    const y = dir === 2 ? 0 : dir === 0 ? rows - 1 : rng.int(0, rows - 1);
    const at = y * cols + x;
    if (draft.pieces[at]) return null;
    draft.pieces[at] = { kind: 'emitter', dir, color };
  }

  const solution: Record<number, Lean> = {};
  const used = () => {
    const l = shine(draft, solution);
    return (
      Object.keys(solution).every((k) => l.hit.has(Number(k))) &&
      Object.entries(draft.pieces).every(([k, p]) => p.kind !== 'splitter' || l.hit.has(Number(k)))
    );
  };
  const jobs = rng.shuffle([
    ...Array<'mirror'>(spec.mirrors).fill('mirror'),
    ...Array<'splitter'>(spec.splitters).fill('splitter'),
  ]);
  for (const job of jobs) {
    // Bend one of the last stretches, never right in front of where it came from.
    const tails = shine(draft, solution).tails.filter((x) => x.cells.length > 1);
    if (!tails.length) return null;
    const at = rng.pick(rng.pick(tails).cells.slice(1));
    const lean = rng.int(0, 1) as Lean;
    if (job === 'mirror') solution[at] = lean;
    else draft.pieces[at] = { kind: 'splitter', lean };
    if (!used()) return null;
  }

  // Targets go where the light ends; where two colours cross, one target can want both.
  let mixed = false;
  for (let guard = 0; guard < 12; guard++) {
    const tails = shine(draft, solution).tails.filter((x) => x.cells.length);
    if (!tails.length) break;
    if (spec.mix && !mixed) {
      const crossings = tails.flatMap((a) =>
        tails.flatMap((b) => (a.color < b.color ? a.cells.filter((c) => b.cells.includes(c)) : [])),
      );
      if (!crossings.length) return null;
      draft.pieces[rng.pick(crossings)] = { kind: 'target', need: 0 };
      mixed = true;
      continue;
    }
    const { cells } = tails[0]!;
    draft.pieces[rng.pick(cells.slice(-2))] = { kind: 'target', need: 0 };
  }
  const light = shine(draft, solution);
  if (!Object.keys(solution).every((k) => light.hit.has(Number(k)))) return null;
  // Every beam has to end in a target: a loose one would only confuse.
  if (light.tails.some((x) => x.cells.length)) return null;
  let targets = 0;
  let mixes = 0;
  for (const key in draft.pieces) {
    const p = draft.pieces[key]!;
    if (p.kind !== 'target') continue;
    const need = light.got[Number(key)];
    if (!need) return null;
    draft.pieces[key] = { kind: 'target', need };
    targets++;
    if (!PRIMARIES.some((c) => c === need)) mixes++;
  }
  if (targets < spec.colors - (spec.mix ? 1 : 0) || (spec.mix && !mixes)) return null;

  const free = Array.from({ length: count }, (_, i) => i).filter(
    (i) => !draft.pieces[i] && solution[i] === undefined && !light.passed.has(i),
  );
  for (const i of rng.shuffle(free).slice(0, spec.walls)) draft.pieces[i] = { kind: 'wall' };

  return { ...draft, mirrors: spec.mirrors, solution };
}

/** Can it be done with this few mirrors? Only cells that light reaches are worth trying. */
export function solvableWith(level: Level, mirrors: number, placed: Placed = {}): boolean {
  const light = shine(level, placed);
  if (light.solved) return true;
  if (!mirrors) return false;
  for (const at of light.passed)
    for (const lean of [0, 1] as const)
      if (solvableWith(level, mirrors - 1, { ...placed, [at]: lean })) return true;
  return false;
}

export function makeLevel(
  rng: SeededRng,
  size: { cols: number; rows: number },
  spec: Spec,
  decoys: number,
): Level {
  let s = spec;
  for (let tries = 1; ; tries++) {
    // A crowded wish on a small board may be out of luck: ask for a little less now and then.
    if (tries % 1500 === 0)
      s =
        s.splitters > 0
          ? { ...s, splitters: 0 }
          : s.mirrors > 2
            ? { ...s, mirrors: s.mirrors - 1 }
            : { ...s, mix: false, colors: 1 };
    const level = attempt(rng, size.cols, size.rows, s);
    // No giveaways: it must need more than one or two well-placed mirrors.
    if (!level || solvableWith(level, Math.min(2, s.mirrors - 1))) continue;
    if (!decoys) return level;
    const { passed } = shine(level, level.solution);
    const free = Array.from({ length: size.cols * size.rows }, (_, i) => i).filter(
      (i) => !level.pieces[i] && level.solution[i] === undefined && !passed.has(i),
    );
    const pieces = { ...level.pieces };
    for (const i of rng.shuffle(free).slice(0, decoys))
      pieces[i] = { kind: 'mirror', lean: rng.int(0, 1) as Lean };
    const glued = { ...level, pieces };
    if (!solvableWith(glued, 1)) return glued;
  }
}

export const HINT_COST = 50;
export const SHOT_COST = 20;
export const SPARE_PTS = 30;
export const LIT_PTS = 25;

export function pointsFor(o: {
  solved: boolean;
  lit: number;
  spare: number;
  bonus: number;
  lost: number;
}): number {
  return o.solved
    ? Math.max(10, 200 + o.bonus + o.spare * SPARE_PTS - o.lost)
    : Math.max(0, o.lit * LIT_PTS - o.lost);
}

export const litCount = (level: Level, light: Light) =>
  Object.entries(level.pieces).filter(([k, p]) => p.kind === 'target' && light.got[Number(k)] === p.need)
    .length;

/** The next mirror of the known solution that is not in place yet. */
export function hintFor(level: Level, placed: Placed): { at: number; lean: Lean } | null {
  for (const key in level.solution)
    if (placed[key] !== level.solution[key]) return { at: Number(key), lean: level.solution[key]! };
  return null;
}

export type TroubleKind = 'flip' | 'moth';
export interface Trouble {
  at: number;
  kind: TroubleKind;
  pick: number;
}
export const WARN_MS = 1500;
export const MOTH_MS = 8000;

export function makeTroubles(rng: SeededRng, limitMs: number, flip: boolean, moth: boolean): Trouble[] {
  const out: Trouble[] = [];
  for (const [kind, on] of [
    ['flip', flip],
    ['moth', moth],
  ] as const)
    if (on)
      for (let at = rng.int(9000, 14_000); at < limitMs; at += rng.int(11_000, 17_000))
        out.push({ at, kind, pick: rng.int(0, 9999) });
  return out.sort((a, b) => a.at - b.at);
}
