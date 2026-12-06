import type { GameResult, LocalizedText } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';

/**
 * Traffic Cam Count: pure rules and traffic simulation (no canvas here).
 *
 * The world is a straight road seen by a pole-mounted camera. Distances are metres:
 * `x` is across the road (0 = road centre), `z` is the distance from the camera along
 * the road. Vehicles spawn far away (`scene.far`) and drive towards the camera; one that
 * crosses `scene.lineZ` while counting is on adds its value to the count.
 */

export type SideKind = 'shops' | 'offices' | 'river' | 'beach' | 'park';
export type TimeOfDay = 'day' | 'dusk' | 'night' | 'rain';
export type Density = 'light' | 'normal' | 'heavy';

export interface Camera {
  /** Camera position across the road (m). */
  cx: number;
  /** Camera height (m). */
  h: number;
  /** Focal length in logical pixels (the view is 300 logical px wide). */
  f: number;
  /** Horizon height in logical pixels from the top. */
  hor: number;
}

export interface Scene {
  id: string;
  name: LocalizedText;
  /** Street name shown on the camera's overlay. */
  street: string;
  cam: Camera;
  /** Lane centres (m). */
  lanes: number[];
  /** Half the road width (m). */
  road: number;
  /** Where the sidewalk ends and the roadside scenery begins (m from the centre). */
  edge: number;
  lineZ: number;
  far: number;
  left: SideKind;
  right: SideKind;
}

export const SCENES: Scene[] = [
  {
    id: 'soi',
    name: { th: 'ซอยตึกแถว', en: 'Shophouse soi' },
    street: 'SOI SUKHUMVIT 71',
    cam: { cx: 0.8, h: 7, f: 260, hor: 70 },
    lanes: [-2.8, 0, 2.8],
    road: 4.2,
    edge: 7,
    lineZ: 7.5,
    far: 95,
    left: 'shops',
    right: 'shops',
  },
  {
    id: 'avenue',
    name: { th: 'ถนนใหญ่ใจกลางเมือง', en: 'City avenue' },
    street: 'RAMA IV RD',
    cam: { cx: 0, h: 9, f: 250, hor: 60 },
    lanes: [-4.95, -1.65, 1.65, 4.95],
    road: 6.6,
    edge: 9.6,
    lineZ: 9,
    far: 110,
    left: 'offices',
    right: 'offices',
  },
  {
    id: 'river',
    name: { th: 'ถนนเลียบแม่น้ำ (มุมสูง)', en: 'Riverside road (high cam)' },
    street: 'CHAROEN KRUNG RD',
    cam: { cx: -1, h: 14, f: 230, hor: 20 },
    lanes: [-1.6, 1.6],
    road: 3.2,
    edge: 5.4,
    lineZ: 10.5,
    far: 80,
    left: 'river',
    right: 'park',
  },
  {
    id: 'beach',
    name: { th: 'ถนนเลียบหาด', en: 'Beach road' },
    street: 'BEACH RD · PATTAYA',
    cam: { cx: 2.4, h: 6, f: 235, hor: 150 },
    lanes: [-1.6, 1.6],
    road: 3.2,
    edge: 5.6,
    lineZ: 9,
    far: 85,
    left: 'shops',
    right: 'beach',
  },
];

export type VehicleKind = 'bike' | 'rider' | 'car' | 'taxi' | 'tuk' | 'bus' | 'police';

export interface VehicleSpec {
  /** Width, length and height (m). */
  w: number;
  L: number;
  ht: number;
  /** Cruising speed range (m/s). */
  v: [number, number];
  /** Spawn weight. */
  weight: number;
  /** How much one crossing adds to the count. */
  value: number;
  small: boolean;
}

export const SPECS: Record<VehicleKind, VehicleSpec> = {
  bike: { w: 0.5, L: 1.8, ht: 1.7, v: [15, 19], weight: 5, value: 1, small: true },
  rider: { w: 0.5, L: 1.8, ht: 1.7, v: [17, 21], weight: 2.2, value: 1, small: true },
  car: { w: 1.75, L: 4.3, ht: 1.5, v: [13, 16], weight: 3, value: 1, small: false },
  taxi: { w: 1.75, L: 4.3, ht: 1.7, v: [13, 16], weight: 1, value: 1, small: false },
  tuk: { w: 1.4, L: 2.7, ht: 1.8, v: [11, 13], weight: 1, value: 1, small: false },
  bus: { w: 2.5, L: 11, ht: 3.35, v: [10, 11.5], weight: 0.6, value: 1, small: false },
  police: { w: 1.75, L: 4.3, ht: 1.6, v: [17, 18], weight: 0.45, value: 3, small: false },
};

const KINDS = Object.keys(SPECS) as VehicleKind[];

/** Seconds between spawn attempts, by traffic density. */
export const SPAWN_GAP: Record<Density, [number, number]> = {
  light: [0.42, 0.8],
  normal: [0.24, 0.5],
  heavy: [0.15, 0.32],
};

export interface Vehicle {
  id: number;
  kind: VehicleKind;
  x: number;
  /** Distance of the vehicle's front from the camera (m). */
  z: number;
  /** Current and cruising speed (m/s). */
  v: number;
  vMax: number;
  /** Cosmetic: colour pick and shirt/helmet pick, 0…1. */
  look: number;
  counted: boolean;
  /** A bus that pulls in at a stop: stops when its front reaches this z. */
  stopAt?: number;
  stopUntil?: number;
}

export interface Crossing {
  id: number;
  kind: VehicleKind;
  value: number;
  x: number;
}

export interface WorldOptions {
  density: Density;
  /** More police and tuk-tuks, denser traffic. */
  chaos: boolean;
  /** A bus stops at a bus stop in the left lane for a few seconds while counting. */
  busStop: boolean;
}

export interface World {
  scene: Scene;
  opts: WorldOptions;
  /** Simulated seconds. */
  t: number;
  vehicles: Vehicle[];
  count: number;
  counting: boolean;
  /** Crossings since the last step (for effects). */
  crossings: Crossing[];
  nextSpawn: number;
  nextId: number;
  busStopDone: boolean;
}

export function createWorld(scene: Scene, opts: WorldOptions, rng: SeededRng): World {
  const w: World = {
    scene,
    opts,
    t: 0,
    vehicles: [],
    count: 0,
    counting: false,
    crossings: [],
    nextSpawn: 0,
    nextId: 1,
    busStopDone: false,
  };
  // Warm up so the road is already busy when the camera "turns on".
  for (let i = 0; i < 80; i++) stepWorld(w, 0.1, rng, null);
  w.t = 0;
  w.crossings = [];
  return w;
}

function weightOf(kind: VehicleKind, opts: WorldOptions): number {
  const base = SPECS[kind].weight;
  if (!opts.chaos) return base;
  return kind === 'police' ? base * 3 : kind === 'tuk' ? base * 2 : base;
}

export function pickKind(rng: SeededRng, opts: WorldOptions): VehicleKind {
  let total = 0;
  for (const k of KINDS) total += weightOf(k, opts);
  let r = rng.next() * total;
  for (const k of KINDS) {
    r -= weightOf(k, opts);
    if (r < 0) return k;
  }
  return 'bike';
}

const overlapsX = (a: { x: number; kind: VehicleKind }, x: number, w: number) =>
  Math.abs(a.x - x) < (SPECS[a.kind].w + w) / 2 + 0.25;

/** True if a vehicle of this size placed with its front at z would touch another one. */
export function blocked(world: World, kind: VehicleKind, x: number, z: number): boolean {
  const s = SPECS[kind];
  return world.vehicles.some((o) => {
    if (!overlapsX(o, x, s.w)) return false;
    const oBack = o.z + SPECS[o.kind].L;
    return z < oBack + 2 && o.z < z + s.L + 2;
  });
}

function laneX(world: World, rng: SeededRng, kind: VehicleKind, lane: number): number {
  const lanes = world.scene.lanes;
  const width = lanes.length > 1 ? Math.abs(lanes[1]! - lanes[0]!) : 3;
  const spread = SPECS[kind].small ? width * 0.32 : 0.12;
  return lanes[lane]! + rng.range(-spread, spread);
}

export function spawn(
  world: World,
  rng: SeededRng,
  kind: VehicleKind,
  z: number,
  extra: Partial<Vehicle> = {},
  lane?: number,
): Vehicle | null {
  const s = SPECS[kind];
  const li = lane ?? rng.int(0, world.scene.lanes.length - 1);
  const x = laneX(world, rng, kind, li);
  if (blocked(world, kind, x, z)) return null;
  const vMax = rng.range(s.v[0], s.v[1]);
  const v: Vehicle = {
    id: world.nextId++,
    kind,
    x,
    z,
    v: vMax,
    vMax,
    look: rng.next(),
    counted: false,
    ...extra,
  };
  world.vehicles.push(v);
  return v;
}

/**
 * Advance the world by dt seconds. `remaining` is the counting time left (null when
 * not counting); in the last seconds a swarm of delivery riders is timed to arrive.
 */
export function stepWorld(world: World, dt: number, rng: SeededRng, remaining: number | null): void {
  const { scene, opts } = world;
  world.t += dt;
  world.crossings = [];

  // Regular traffic.
  world.nextSpawn -= dt;
  if (world.nextSpawn <= 0) {
    const gap = SPAWN_GAP[opts.chaos && opts.density !== 'heavy' ? 'heavy' : opts.density];
    world.nextSpawn = rng.range(gap[0], gap[1]);
    spawn(world, rng, pickKind(rng, opts), scene.far);
  }

  // Bus stop twist: one bus, sent early enough to stop in front of the camera mid-count.
  if (opts.busStop && world.counting && !world.busStopDone && remaining !== null) {
    world.busStopDone = true;
    const z = Math.min(scene.far, scene.lineZ + 40);
    const stopAt = scene.lineZ + 9;
    const bus =
      spawn(world, rng, 'bus', z, { stopAt }, 0) ?? spawn(world, rng, 'bus', scene.far, { stopAt }, 0);
    if (!bus) world.busStopDone = false;
  }

  // The last-seconds rush: riders placed so they reach the line just before time is up.
  if (
    remaining !== null &&
    remaining < 7 &&
    remaining > 1 &&
    rng.chance(Math.min(1, dt * 1.6 * scene.lanes.length))
  ) {
    const speed = rng.range(SPECS.rider.v[0], SPECS.rider.v[1]);
    const arrive = rng.range(Math.max(0.15, remaining - 3), remaining - 0.15);
    const z = scene.lineZ + speed * arrive;
    if (z <= scene.far && z > scene.lineZ + 25) {
      const r = spawn(world, rng, 'rider', z);
      if (r) {
        r.v = speed;
        r.vMax = speed;
      }
    }
  }

  // Move: nearest first, each vehicle keeps a gap behind the one ahead in its path.
  const list = world.vehicles.sort((a, b) => a.z - b.z);
  for (let i = 0; i < list.length; i++) {
    const o = list[i]!;
    const s = SPECS[o.kind];
    if (o.stopAt !== undefined && o.stopUntil === undefined && o.z <= o.stopAt) {
      o.stopUntil = world.t + 3.5;
      o.v = 0;
    }
    const stopped = o.stopUntil !== undefined && world.t < o.stopUntil;
    if (stopped) o.v = 0;
    else o.v = Math.min(o.vMax, o.v + 7 * dt);

    let leader: Vehicle | null = null;
    for (let j = i - 1; j >= 0; j--) {
      const a = list[j]!;
      if (overlapsX(a, o.x, s.w)) {
        leader = a;
        break;
      }
    }
    const prevZ = o.z;
    o.z -= o.v * dt;
    if (leader) {
      const minZ = leader.z + SPECS[leader.kind].L + 1.5;
      if (o.z < minZ) {
        o.z = Math.min(prevZ, minZ);
        o.v = Math.min(o.v, leader.v);
      }
    }
    if (prevZ > scene.lineZ && o.z <= scene.lineZ && !o.counted) {
      o.counted = true;
      if (world.counting) {
        world.count += s.value;
        world.crossings.push({ id: o.id, kind: o.kind, value: s.value, x: o.x });
      }
    }
  }
  world.vehicles = list.filter((o) => o.z > 1.2);
}

// ------------------------------------------------------------------ the four picks

/**
 * Players pick one of four boxes against two edge numbers `low` < `high`:
 *  under: below low · range: strictly between · over: above high · exact: low or high.
 */
export type Pick = 'under' | 'range' | 'over' | 'exact';
export const PICKS: Pick[] = ['under', 'range', 'over', 'exact'];

/** Riskier boxes pay more. */
export const PICK_POINTS: Record<Pick, number> = { under: 2, over: 2, range: 3, exact: 6 };

export interface PickLine {
  low: number;
  high: number;
}

export function bucketOf(count: number, line: PickLine): Pick {
  if (count === line.low || count === line.high) return 'exact';
  if (count < line.low) return 'under';
  if (count > line.high) return 'over';
  return 'range';
}

/** Whether a pick is already decided while counting (counts only go up). */
export function liveStatus(pick: Pick, count: number, line: PickLine): 'won' | 'lost' | 'alive' {
  if (pick === 'under') return count >= line.low ? 'lost' : 'alive';
  if (pick === 'range') return count >= line.high ? 'lost' : 'alive';
  if (pick === 'over') return count > line.high ? 'won' : 'alive';
  return count > line.high ? 'lost' : 'alive';
}

/**
 * Estimate the round's count by running a copy of the world forward on its own random
 * stream: close to what will happen, but not the same traffic.
 */
export function forecast(world: World, seconds: number, rng: SeededRng): number {
  const copy: World = {
    ...world,
    vehicles: world.vehicles.map((v) => ({ ...v })),
    crossings: [],
    count: 0,
    counting: true,
    busStopDone: false,
  };
  for (let t = 0; t < seconds; t += 0.05) stepWorld(copy, 0.05, rng, seconds - t);
  return copy.count;
}

/** Edge numbers around the forecast, nudged at random so the middle is not a sure thing. */
export function makeLine(expected: number, rng: SeededRng): PickLine {
  const gap = Math.max(2, Math.round(expected * 0.08));
  const centre = Math.max(gap + 1, Math.round(expected + rng.range(-0.6, 0.6) * gap));
  return { low: centre - gap, high: centre + gap };
}

export interface PickScore {
  pick: Pick | null;
  won: boolean;
  points: number;
}

export function scorePicks(
  picks: Readonly<Record<string, Pick>>,
  ids: readonly string[],
  actual: number,
  line: PickLine,
): Record<string, PickScore> {
  const winner = bucketOf(actual, line);
  return Object.fromEntries(
    ids.map((id) => {
      const pick = picks[id] ?? null;
      const won = pick === winner;
      return [id, { pick, won, points: won && pick ? PICK_POINTS[pick] : 0 }];
    }),
  );
}

/** Order of camera scenes for a session: every scene once before any repeats. */
export function sceneOrder(rng: SeededRng, rounds: number): Scene[] {
  const out: Scene[] = [];
  while (out.length < rounds) {
    const batch = rng.shuffle(SCENES);
    // Avoid the same camera twice in a row across batches.
    if (out.length && batch[0]!.id === out[out.length - 1]!.id) batch.push(batch.shift()!);
    out.push(...batch);
  }
  return out.slice(0, rounds);
}

export function pickTimeOfDay(rng: SeededRng): TimeOfDay {
  const r = rng.next();
  return r < 0.4 ? 'day' : r < 0.6 ? 'dusk' : r < 0.82 ? 'night' : 'rain';
}

export function pickDensity(rng: SeededRng): Density {
  return rng.pick<Density>(['light', 'normal', 'normal', 'heavy']);
}

export function buildResult(totals: Readonly<Record<string, number>>, exact: number): GameResult {
  return resultFromScores({ ...totals }, { scoreUnit: 'points', stats: { exact } });
}
