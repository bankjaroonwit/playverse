import type { GameResult, LocalizedText } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';
import type { SeededRng } from '@/core/services';

/**
 * Weigh It Right: pure rules. Every round has a target weight in grams and one of three
 * challenges; everyone gets the same round so turns are fair.
 *  - pour: hold to pour grains into a bowl; grains already falling still land after you let go.
 *  - items: put foods with hidden weights on the scale.
 *  - balance: load weights on a balance until it matches a mystery box.
 */

export type RoundType = 'pour' | 'items' | 'balance';

export interface Material {
  id: string;
  name: LocalizedText;
  /** Grain colours [main, shade]. */
  colors: [string, string];
}

export const MATERIALS: Material[] = [
  { id: 'rice', name: { th: 'ข้าวสาร', en: 'rice' }, colors: ['#f6f1e1', '#c4b48e'] },
  { id: 'sugar', name: { th: 'น้ำตาล', en: 'sugar' }, colors: ['#ffffff', '#aab8c8'] },
  { id: 'beans', name: { th: 'ถั่วเขียว', en: 'mung beans' }, colors: ['#7fb447', '#55852b'] },
  { id: 'coffee', name: { th: 'เมล็ดกาแฟ', en: 'coffee beans' }, colors: ['#7a4a2a', '#4f2e18'] },
  { id: 'sand', name: { th: 'ทรายสี', en: 'coloured sand' }, colors: ['#ff8fb8', '#e2598f'] },
];

export interface FoodDef {
  id: string;
  emoji: string;
  name: LocalizedText;
  /** Realistic weight range (g). */
  range: [number, number];
}

export const FOODS: FoodDef[] = [
  { id: 'egg', emoji: '🥚', name: { th: 'ไข่', en: 'Egg' }, range: [50, 70] },
  { id: 'lemon', emoji: '🍋', name: { th: 'มะนาว', en: 'Lemon' }, range: [60, 110] },
  { id: 'banana', emoji: '🍌', name: { th: 'กล้วย', en: 'Banana' }, range: [100, 150] },
  { id: 'carrot', emoji: '🥕', name: { th: 'แครอท', en: 'Carrot' }, range: [70, 130] },
  { id: 'onion', emoji: '🧅', name: { th: 'หัวหอม', en: 'Onion' }, range: [110, 180] },
  { id: 'apple', emoji: '🍎', name: { th: 'แอปเปิล', en: 'Apple' }, range: [150, 230] },
  { id: 'orange', emoji: '🍊', name: { th: 'ส้ม', en: 'Orange' }, range: [140, 240] },
  { id: 'mango', emoji: '🥭', name: { th: 'มะม่วง', en: 'Mango' }, range: [250, 400] },
  { id: 'corn', emoji: '🌽', name: { th: 'ข้าวโพด', en: 'Corn' }, range: [200, 320] },
  { id: 'coconut', emoji: '🥥', name: { th: 'มะพร้าว', en: 'Coconut' }, range: [600, 900] },
  { id: 'pineapple', emoji: '🍍', name: { th: 'สับปะรด', en: 'Pineapple' }, range: [900, 1400] },
  { id: 'melon', emoji: '🍉', name: { th: 'แตงโม', en: 'Watermelon' }, range: [1500, 2600] },
];

export interface Food {
  def: FoodDef;
  /** Hidden weight for this round (g). */
  grams: number;
}

/** The balance's weight set: any multiple of 10 g up to 2100 g can be made. */
export const WEIGHTS = [1000, 500, 200, 200, 100, 50, 20, 20, 10];

export interface RoundPlan {
  type: RoundType;
  target: number;
  material: Material;
  /** Foods on the shelf (items rounds). */
  foods: Food[];
}

export type LevelId = 'easy' | 'normal' | 'hard';

/** What each difficulty gives away and how much freedom it allows. */
export interface Level {
  /** The digital readout works while playing (otherwise only the needle). */
  lcd: boolean;
  /** A green notch on the dial marks the target. */
  notch: boolean;
  /** How many separate pours a turn allows (null = any). */
  presses: number | null;
  /** Every new pour starts with a glug of this fraction of the target. */
  glug: number;
  /** Starting flow per second, as a fraction of the target. */
  baseFlow: number;
  /** How many foods can be taken back off (null = any). */
  removals: number | null;
  /** The balance stays level while the loads differ by less than this fraction. */
  deadZone: number;
  /** How many weight moves a balance turn allows (null = any). */
  moves: number | null;
}

export const LEVELS: Record<LevelId, Level> = {
  easy: {
    lcd: true,
    notch: true,
    presses: null,
    glug: 0,
    baseFlow: 0.05,
    removals: null,
    deadZone: 0,
    moves: null,
  },
  normal: {
    lcd: false,
    notch: true,
    presses: 3,
    glug: 0.06,
    baseFlow: 0.12,
    removals: 2,
    deadZone: 0.03,
    moves: 8,
  },
  hard: {
    lcd: false,
    notch: false,
    presses: 2,
    glug: 0.1,
    baseFlow: 0.18,
    removals: 0,
    deadZone: 0.06,
    moves: 6,
  },
};

export function levelOf(id: string | undefined): Level {
  return LEVELS[(id as LevelId) in LEVELS ? (id as LevelId) : 'normal'];
}

export interface Mods {
  blind: boolean;
  wind: boolean;
  cat: boolean;
  timer: boolean;
}

/** Turn length (s) by round type. */
export function turnSeconds(type: RoundType, mods: Pick<Mods, 'timer'>): number {
  const base = type === 'pour' ? 12 : type === 'items' ? 18 : 20;
  return mods.timer ? Math.round(base / 2) : base;
}

export function roundTypes(rng: SeededRng, rounds: number, setting: string): RoundType[] {
  if (setting === 'pour' || setting === 'items' || setting === 'balance') return Array(rounds).fill(setting);
  const out: RoundType[] = [];
  while (out.length < rounds) {
    const batch = rng.shuffle<RoundType>(['pour', 'items', 'balance']);
    if (out.length && batch[0] === out[out.length - 1]) batch.push(batch.shift()!);
    out.push(...batch);
  }
  return out.slice(0, rounds);
}

const round10 = (g: number) => Math.round(g / 10) * 10;

export function makePlan(rng: SeededRng, type: RoundType): RoundPlan {
  const material = rng.pick(MATERIALS);
  if (type === 'items') {
    const foods = rng
      .shuffle(FOODS)
      .slice(0, 8)
      .sort((a, b) => a.range[0] - b.range[0])
      .map((def) => ({ def, grams: rng.int(def.range[0], def.range[1]) }));
    // The target is a real combination of 2–5 foods (repeats allowed), so a perfect score exists.
    let target = 0;
    const picks = rng.int(2, 5);
    for (let i = 0; i < picks; i++) target += rng.pick(foods).grams;
    return { type, target, material, foods };
  }
  if (type === 'balance') return { type, target: round10(rng.int(60, 1900)), material, foods: [] };
  return { type, target: round10(rng.int(200, 1500)), material, foods: [] };
}

// ------------------------------------------------------------------ scoring

export interface TurnScore {
  measured: number;
  target: number;
  diff: number;
  /** Relative error, 0…∞. */
  error: number;
  perfect: boolean;
  points: number;
}

export function scoreTurn(measured: number, target: number): TurnScore {
  const diff = Math.round(Math.abs(measured - target));
  const error = diff / target;
  let points: number;
  if (diff <= Math.max(2, target * 0.005)) points = 10;
  else if (error <= 0.015) points = 8;
  else if (error <= 0.03) points = 6;
  else if (error <= 0.06) points = 4;
  else if (error <= 0.12) points = 2;
  else if (error <= 0.25) points = 1;
  else points = 0;
  return { measured: Math.round(measured), target, diff, error, perfect: points === 10, points };
}

/** +2 to the closest player(s) of a round when 2+ played. Returns the bonus per player. */
export function roundBonus(scores: Readonly<Record<string, TurnScore>>): Record<string, number> {
  const ids = Object.keys(scores);
  const out: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  if (ids.length < 2) return out;
  const best = Math.min(...ids.map((id) => scores[id]!.diff));
  for (const id of ids) if (scores[id]!.diff === best) out[id] = 2;
  return out;
}

export function buildResult(totals: Readonly<Record<string, number>>, perfects: number): GameResult {
  return resultFromScores({ ...totals }, { scoreUnit: 'points', stats: { perfects } });
}

/** Grams as the scale shows them: "350 g" / "1.37 kg". */
export function formatGrams(g: number, locale: 'th' | 'en'): string {
  const r = Math.round(g);
  if (Math.abs(r) >= 1000) {
    const kg = (r / 1000).toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    return locale === 'th' ? `${kg} กก.` : `${kg} kg`;
  }
  return locale === 'th' ? `${r} ก.` : `${r} g`;
}

// ------------------------------------------------------------------ the scale's needle

/** A spring needle: it lags, overshoots and settles like a kitchen dial. */
export interface Needle {
  value: number;
  vel: number;
}

export function stepNeedle(n: Needle, load: number, dt: number): void {
  const k = 60;
  const c = 9;
  // Sub-steps keep the spring stable on slow frames.
  const steps = Math.max(1, Math.ceil(dt / 0.01));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    n.vel += (k * (load - n.value) - c * n.vel) * h;
    n.value += n.vel * h;
  }
}

export function settled(n: Needle, load: number): boolean {
  return Math.abs(n.value - load) < Math.max(1, load * 0.002) && Math.abs(n.vel) < Math.max(3, load * 0.01);
}

// ------------------------------------------------------------------ pouring

/** Seconds a grain takes from the spout to the bowl. */
export const FALL_SEC = 0.45;

export interface Pour {
  /** Grams in the bowl. */
  mass: number;
  /** Grams in the air, landing at time `at`. */
  air: { m: number; at: number }[];
  flow: number;
  holdT: number;
  t: number;
  /** Grams blown away by the wind. */
  lost: number;
  gust: number;
}

export function createPour(): Pour {
  return { mass: 0, air: [], flow: 0, holdT: 0, t: 0, lost: 0, gust: 0 };
}

/** Flow speeds up the longer you hold, scaled so every target takes a similar time. */
export function flowRate(target: number, holdT: number, baseFlow = 0.05): number {
  const base = target * baseFlow;
  const max = target * 0.32;
  return Math.min(max, base + target * 0.18 * holdT);
}

export function stepPour(
  p: Pour,
  dt: number,
  holding: boolean,
  target: number,
  wind: boolean,
  rng: SeededRng,
  level: Pick<Level, 'glug' | 'baseFlow'> = { glug: 0, baseFlow: 0.05 },
): void {
  p.t += dt;
  if (holding) {
    // A new pour opens with a glug: no trickling up to the target a few grains at a time.
    if (p.holdT === 0 && level.glug > 0) p.air.push({ m: target * level.glug, at: p.t + FALL_SEC });
    p.holdT += dt;
    p.flow = flowRate(target, p.holdT, level.baseFlow);
    p.air.push({ m: p.flow * dt, at: p.t + FALL_SEC });
  } else {
    p.holdT = 0;
    p.flow = 0;
  }
  if (wind) {
    // Gusts come and go; during one, part of the falling grains miss the bowl.
    p.gust = Math.max(0, p.gust - dt);
    if (p.gust === 0 && rng.chance(dt * 0.35)) p.gust = rng.range(0.8, 1.6);
  }
  const keep: Pour['air'] = [];
  for (const a of p.air) {
    if (a.at > p.t) {
      keep.push(a);
      continue;
    }
    const blown = p.gust > 0 ? a.m * 0.45 : 0;
    p.lost += blown;
    p.mass += a.m - blown;
  }
  p.air = keep;
}

export const inAir = (p: Pour) => p.air.reduce((s, a) => s + a.m, 0);

// ------------------------------------------------------------------ balance

/** Beam angle (radians, + = right pan down) for the two loads. */
export function beamAngle(left: number, right: number, deadZone = 0): number {
  const d = right - left;
  // Pivot friction: near balance the beam cannot tell the difference.
  if (Math.abs(d) <= deadZone * Math.max(left, right)) return 0;
  const span = Math.max(40, (left + right) * 0.12);
  return 0.32 * Math.tanh(d / span);
}

export const sum = (list: readonly number[]) => list.reduce((s, v) => s + v, 0);
