import type { SeededRng } from '@/core/services';

/**
 * Flag Planet rules (pure, unit-tested). See README.md.
 * A little planet spins in space. Tap to launch a flag straight up; it sticks in the
 * planet and spins with it. Hit a flag that is already there and the run is over.
 * Plant every flag to clear the planet; grab the stars on the rim for bonus points.
 *
 * Angles are radians in the planet's own frame. The planet's rotation `rot` is in screen
 * terms (canvas: clockwise is positive), and flags always arrive at the bottom of the
 * planet, which is screen angle π/2.
 */
export const TAU = Math.PI * 2;
/** Two flags closer than this (planet angle) collide. */
export const FLAG_GAP = 0.2;
/** A flag planted this close to a star collects it. */
export const STAR_REACH = 0.24;
export const FLAG_POINTS = 1;
export const STAR_POINTS = 2;
export const CLEAR_POINTS = 3;
/** Every BOSS_EVERY-th planet is a boss. */
export const BOSS_EVERY = 5;

export type Pattern = 'steady' | 'surge' | 'swing' | 'jerk';

export interface Mods {
  fast: boolean;
  chaos: boolean;
  rocks: boolean;
}

export interface PlanetSpec {
  level: number;
  boss: boolean;
  /** Flags to plant. */
  flags: number;
  /** Alien flags already standing on the planet. */
  blockers: number;
  stars: number;
  pattern: Pattern;
  /** Base spin speed, radians per second. */
  speed: number;
  /** Clockwise (1) or anticlockwise (-1) to begin with. */
  dir: 1 | -1;
}

export interface Pin {
  angle: number;
  mine: boolean;
}

export interface Planet {
  spec: PlanetSpec;
  pins: Pin[];
  /** Angles of the stars still on the rim. */
  stars: number[];
  /** Flags still to plant. */
  left: number;
}

export const norm = (a: number) => ((a % TAU) + TAU) % TAU;

/** Smallest distance between two angles, 0…π. */
export function angleGap(a: number, b: number): number {
  const d = norm(a - b);
  return d > Math.PI ? TAU - d : d;
}

/** The planet angle under the landing spot (the bottom of the planet) at rotation `rot`. */
export const impactAngle = (rot: number) => norm(Math.PI / 2 - rot);

const PATTERNS: Pattern[] = ['surge', 'swing', 'steady'];

/** What the `level`-th planet (0-based) looks like: more flags, blockers and speed as you go. */
export function planetSpec(level: number, mods: Mods): PlanetSpec {
  const boss = level % BOSS_EVERY === BOSS_EVERY - 1;
  const flags = boss ? 10 : 5 + Math.min(4, Math.floor(level / 2));
  const blockers = (boss ? 3 : Math.min(4, Math.floor((level + 1) / 2))) + (mods.rocks ? 2 : 0);
  const stars = level === 0 ? 1 : 1 + (level % 2);
  let pattern: Pattern = boss ? 'jerk' : level < 2 ? 'steady' : PATTERNS[level % 3]!;
  if (mods.chaos && !boss) pattern = level % 2 === 0 ? 'swing' : 'jerk';
  const speed = Math.min(3.4, 1.5 + level * 0.14) * (mods.fast ? 1.35 : 1);
  return { level, boss, flags, blockers, stars, pattern, speed, dir: level % 2 === 0 ? 1 : -1 };
}

/** Spin speed (radians per second, signed) `t` seconds into the planet. */
export function spinVelocity(spec: Pick<PlanetSpec, 'pattern' | 'speed' | 'dir'>, t: number): number {
  const { speed, dir } = spec;
  switch (spec.pattern) {
    case 'steady':
      return dir * speed;
    case 'surge':
      // Always the same way, but speeds up and slows down.
      return dir * speed * (1 + 0.75 * Math.sin(t * 2.1));
    case 'swing':
      // Mostly one way, with a short reverse now and then.
      return dir * speed * (0.45 + 0.95 * Math.sin(t * 1.25));
    case 'jerk': {
      // Stop-and-go, changing direction every burst.
      const beat = 1.5;
      const phase = Math.floor(t / beat);
      const frac = (t % beat) / beat;
      const way = phase % 2 === 0 ? dir : -dir;
      return way * speed * 2.1 * Math.sin(Math.PI * frac) ** 2;
    }
  }
}

/** Random angles at least `gap` apart from each other and from `avoid` (best effort). */
function spread(rng: SeededRng, count: number, gap: number, avoid: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    let best = 0;
    let bestRoom = -1;
    for (let tries = 0; tries < 40; tries++) {
      const a = rng.range(0, TAU);
      const room = Math.min(TAU, ...[...out, ...avoid].map((b) => angleGap(a, b)));
      if (room >= gap) {
        best = a;
        bestRoom = room;
        break;
      }
      if (room > bestRoom) {
        best = a;
        bestRoom = room;
      }
    }
    out.push(best);
  }
  return out;
}

/**
 * A fresh planet. The landing spot at rotation 0 is kept clear, so the very first throw
 * can never hit a blocker before the planet has even moved.
 */
export function makePlanet(rng: SeededRng, spec: PlanetSpec): Planet {
  const start = impactAngle(0);
  const blockers = spread(rng, spec.blockers, FLAG_GAP * 2.4, [start]);
  const stars = spread(rng, spec.stars, STAR_REACH * 1.6, [...blockers, start]);
  return {
    spec,
    pins: blockers.map((angle) => ({ angle, mine: false })),
    stars,
    left: spec.flags,
  };
}

export type Throw =
  | { kind: 'crash'; angle: number; planet: Planet }
  | { kind: 'stuck'; angle: number; star: number | null; cleared: boolean; points: number; planet: Planet };

/** A flag lands while the planet is at rotation `rot`. */
export function plant(planet: Planet, rot: number): Throw {
  const angle = impactAngle(rot);
  if (planet.pins.some((p) => angleGap(p.angle, angle) < FLAG_GAP)) return { kind: 'crash', angle, planet };
  const star = planet.stars.findIndex((s) => angleGap(s, angle) < STAR_REACH);
  const left = planet.left - 1;
  const cleared = left === 0;
  const points = FLAG_POINTS + (star >= 0 ? STAR_POINTS : 0) + (cleared ? CLEAR_POINTS : 0);
  return {
    kind: 'stuck',
    angle,
    star: star >= 0 ? star : null,
    cleared,
    points,
    planet: {
      ...planet,
      pins: [...planet.pins, { angle, mine: true }],
      stars: planet.stars.filter((_, i) => i !== star),
      left,
    },
  };
}
