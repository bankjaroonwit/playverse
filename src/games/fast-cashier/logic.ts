import type { SeededRng } from '@/core/services';

/** What the till holds. Notes from 20 up, coins below. */
export const DRAWER = [500, 100, 50, 20, 10, 5, 2, 1] as const;
const ALL_MONEY = [1000, ...DRAWER];
export const isNote = (v: number) => v >= 20;

export const TRAY_MAX = 14;
export const OUT_MS = 950;
/** Patience lost by one wrong try (share of the full bar). */
export const WRONG_COST = 0.2;
export const FAKE_BONUS = 150;
export const FAKE_LOSS = 100;
export const LEAVE_LOSS = 30;
export const NEAT_BONUS = 20;

export type Difficulty = 'easy' | 'normal' | 'hard';
export type Kind = 'auntie' | 'student' | 'office' | 'rider' | 'granny' | 'uncle';
export const KINDS: readonly Kind[] = ['auntie', 'student', 'office', 'rider', 'granny', 'uncle'];
/** How long each kind waits, and what serving them pays: hurried people pay more. */
export const KIND: Record<Kind, { patience: number; pay: number }> = {
  granny: { patience: 1.45, pay: 0.8 },
  auntie: { patience: 1.2, pay: 0.9 },
  uncle: { patience: 1, pay: 1 },
  student: { patience: 1, pay: 1 },
  office: { patience: 0.85, pay: 1.2 },
  rider: { patience: 0.68, pay: 1.5 },
};

export interface Mods {
  empty: boolean;
  extra: boolean;
  fake: boolean;
  cat: boolean;
}

export interface Item {
  icon: string;
  th: string;
  en: string;
  price: number;
}

const item = (icon: string, th: string, en: string, price: number): Item => ({ icon, th, en, price });

/** Round prices for the first customers. */
const EASY_ITEMS = [
  item('💧', 'น้ำเปล่า', 'Water', 10),
  item('🥛', 'นม', 'Milk', 15),
  item('🍞', 'ขนมปัง', 'Bread', 25),
  item('🍦', 'ไอติม', 'Ice cream', 20),
  item('🥚', 'ไข่ต้ม', 'Egg', 5),
  item('🥤', 'ชาเย็น', 'Thai tea', 35),
  item('🍌', 'กล้วย', 'Banana', 10),
];
export const ITEMS = [
  item('🍜', 'บะหมี่ซอง', 'Noodles', 7),
  item('🍬', 'ลูกอม', 'Candy', 3),
  item('🍡', 'ลูกชิ้น', 'Meatballs', 18),
  item('🍪', 'คุกกี้', 'Cookies', 12),
  item('🌭', 'ไส้กรอก', 'Sausage', 39),
  item('🍱', 'ข้าวกล่อง', 'Lunch box', 47),
  item('☕', 'กาแฟ', 'Coffee', 42),
  item('🧃', 'น้ำผลไม้', 'Juice', 23),
  item('🍫', 'ช็อกโกแลต', 'Chocolate', 28),
  item('🧻', 'ทิชชู่', 'Tissue', 59),
  item('🧼', 'สบู่', 'Soap', 33),
  item('🪥', 'แปรงสีฟัน', 'Toothbrush', 64),
  item('🔋', 'ถ่าน', 'Batteries', 86),
  item('🧴', 'แชมพู', 'Shampoo', 129),
  item('☂️', 'ร่ม', 'Umbrella', 189),
  item('🍚', 'ข้าวสาร', 'Rice', 245),
  item('🧸', 'ตุ๊กตา', 'Teddy', 299),
  item('🔌', 'สายชาร์จ', 'Cable', 358),
  item('👟', 'รองเท้า', 'Shoes', 419),
];

/** What gives a fake note away. */
export type Tell = 'face' | 'spelling' | 'color';

export interface Customer {
  kind: Kind;
  items: Item[];
  price: number;
  /** The notes and coins handed over. */
  paid: number[];
  patienceMs: number;
  level: number;
  /** Money the till has run out of (modifier). */
  missing: number[];
  /** Picks up one more thing when this much of the wait has gone (modifier). */
  extra: { item: Item; at: number } | null;
  /** The first note handed over is a forgery (modifier). */
  fake: Tell | null;
}

export const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Fewest pieces for an amount, from the biggest down. Always works while there are 1s. */
export function breakDown(amount: number, from: readonly number[] = DRAWER): number[] {
  const out: number[] = [];
  let left = amount;
  for (const v of from) {
    while (left >= v) {
      out.push(v);
      left -= v;
    }
  }
  return out;
}

export function levelFor(difficulty: Difficulty, i: number): number {
  if (difficulty === 'easy') return Math.min(2, Math.floor(i / 4));
  if (difficulty === 'hard') return Math.min(3, 1 + Math.floor(i / 2));
  return Math.min(3, Math.floor(i / 3));
}

const MAX_PRICE = [95, 98, 480, 980];
const BASE_WAIT = [13_000, 15_000, 17_000, 19_000];
const DIFF_WAIT: Record<Difficulty, number> = { easy: 1.5, normal: 1, hard: 0.85 };

export function makeCustomer(
  rng: SeededRng,
  i: number,
  difficulty: Difficulty,
  mods: Mods,
  last?: Kind,
): Customer {
  const level = levelFor(difficulty, i);
  const max = MAX_PRICE[level]!;
  const kind = rng.pick(KINDS.filter((k) => k !== last));

  // The basket: up to three things that fit the level's price range.
  const items: Item[] = [];
  const want = level === 0 ? rng.int(1, 2) : rng.int(level === 3 ? 2 : 1, 3);
  const pool = rng.shuffle(level === 0 ? EASY_ITEMS : ITEMS);
  if (level >= 2) {
    // Bigger baskets start with something pricey.
    const big = pool.findIndex((x) => x.price > (level === 3 ? 180 : 80) && x.price <= max);
    items.push(...pool.splice(big, 1));
  }
  for (const x of pool) {
    if (items.length >= want) break;
    if (sum(items.map((y) => y.price)) + x.price <= max) items.push(x);
  }
  const price = sum(items.map((x) => x.price));

  // How they pay: a note bigger than the price, a stack of hundreds, or a note plus loose change.
  const notes = [20, 50, 100, 500, 1000].filter((v) => v > price);
  const single = level === 0 || rng.chance(0.75) ? notes[0]! : notes[Math.min(1, notes.length - 1)]!;
  let paid = [level === 1 && single > 100 ? 100 : single];
  const hundreds = Math.ceil((price + 1) / 100) * 100;
  if (level >= 2 && hundreds < 1000 && rng.chance(0.35)) paid = breakDown(hundreds, ALL_MONEY);
  const loose = price % 10;
  if (level >= 2 && loose > 0 && rng.chance(0.35)) paid.push(...breakDown(loose));

  const change = sum(paid) - price;
  const fits = (mods.extra && rng.chance(0.4) ? ITEMS : []).filter(
    (x) => x.price < change && !items.includes(x),
  );
  const extraItem = fits.length ? rng.pick(fits) : null;
  // Run out of one or two kinds of money, as long as the change still takes a sensible number of pieces.
  let missing: number[] = [];
  if (mods.empty && rng.chance(0.65)) {
    for (const v of rng.shuffle([100, 50, 20, 10, 5]).slice(0, rng.int(1, 2))) {
      const from = DRAWER.filter((d) => d !== v && !missing.includes(d));
      const worst = Math.max(
        ...[change, change - (extraItem?.price ?? 0)].map((n) => breakDown(n, from).length),
      );
      if (worst <= 10) missing = [...missing, v];
    }
  }
  const speedUp = Math.max(0.7, 1 - i * 0.012);
  return {
    kind,
    items,
    price,
    paid,
    level,
    patienceMs: Math.round(BASE_WAIT[level]! * KIND[kind].patience * DIFF_WAIT[difficulty] * speedUp),
    missing,
    extra: extraItem && { item: extraItem, at: rng.range(0.15, 0.35) },
    fake: mods.fake && rng.chance(0.3) ? rng.pick(['face', 'spelling', 'color'] as const) : null,
  };
}

/** The whole queue, the same for every player so passing the phone stays fair. */
export function makeQueue(rng: SeededRng, n: number, difficulty: Difficulty, mods: Mods): Customer[] {
  const out: Customer[] = [];
  for (let i = 0; i < n; i++) out.push(makeCustomer(rng, i, difficulty, mods, out[i - 1]?.kind));
  return out;
}

/** Points for a right answer: 100, up to 100 more for speed, by kind, plus 10% per streak step (max +100%). */
export function points(leftShare: number, streak: number, kind: Kind): number {
  const base = (100 + 100 * Math.max(0, Math.min(1, leftShare))) * KIND[kind].pay;
  return Math.round(base * (1 + Math.min(10, Math.max(0, streak - 1)) * 0.1));
}

export type Ev =
  | { type: 'right'; pts: number; neat: boolean }
  | { type: 'wrong'; diff: number }
  | { type: 'left' }
  | { type: 'caught'; pts: number }
  | { type: 'fooled' }
  | { type: 'accused' }
  | { type: 'extra' }
  | { type: 'next' }
  | { type: 'over' };

export interface Piece {
  id: number;
  v: number;
}

export type Phase = 'serve' | 'happy' | 'angry' | 'caught' | 'over';

/** 0 calm · 1 waiting · 2 cross. The exits override it. */
export function moodOf(phase: Phase, left: number): number {
  if (phase === 'happy') return 0;
  if (phase === 'angry' || phase === 'caught') return 2;
  return left > 0.55 ? 0 : left > 0.28 ? 1 : 2;
}

export interface View {
  i: number;
  phase: Phase;
  tray: Piece[];
  /** Share of patience left, 0–1. */
  left: number;
  secs: number;
  score: number;
  streak: number;
  bestStreak: number;
  served: number;
  lost: number;
  added: boolean;
  price: number;
}

/** One player's shift behind the till. Time only moves through step(), so pausing is free. */
export class Shift {
  private i = 0;
  private phase: Phase = 'serve';
  private tray: Piece[] = [];
  private left: number;
  private out = 0;
  private time: number;
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private served = 0;
  private lost = 0;
  private added = false;
  private seq = 0;
  private readonly queue: readonly Customer[];

  constructor(queue: readonly Customer[], seconds: number) {
    this.queue = queue;
    this.time = seconds * 1000;
    this.left = queue[0]!.patienceMs;
  }

  get customer(): Customer {
    return this.queue[this.i % this.queue.length]!;
  }

  get price(): number {
    const c = this.customer;
    return c.price + (this.added ? c.extra!.item.price : 0);
  }

  get change(): number {
    return sum(this.customer.paid) - this.price;
  }

  view(): View {
    return {
      i: this.i,
      phase: this.phase,
      tray: [...this.tray],
      left: Math.max(0, this.left / this.customer.patienceMs),
      secs: Math.max(0, Math.ceil(this.time / 1000)),
      score: this.score,
      streak: this.streak,
      bestStreak: this.bestStreak,
      served: this.served,
      lost: this.lost,
      added: this.added,
      price: this.price,
    };
  }

  step(dt: number): Ev[] {
    if (this.phase === 'over') return [];
    this.time -= dt;
    if (this.time <= 0) {
      this.phase = 'over';
      return [{ type: 'over' }];
    }
    if (this.phase !== 'serve') {
      this.out -= dt;
      if (this.out > 0) return [];
      this.i++;
      this.phase = 'serve';
      this.tray = [];
      this.added = false;
      this.left = this.customer.patienceMs;
      return [{ type: 'next' }];
    }
    const evs: Ev[] = [];
    const c = this.customer;
    this.left -= dt;
    if (c.extra && !this.added && this.left <= c.patienceMs * (1 - c.extra.at)) {
      this.added = true;
      // A bit of time back, since the sum has to be done again.
      this.left = Math.min(c.patienceMs, this.left + c.patienceMs * 0.2);
      evs.push({ type: 'extra' });
    }
    if (this.left <= 0) {
      this.lost++;
      this.streak = 0;
      this.pay(-LEAVE_LOSS);
      this.leave('angry');
      evs.push({ type: 'left' });
    }
    return evs;
  }

  /** Put money on the tray. False when there's no room or the till is out of it. */
  put(v: number): boolean {
    if (this.phase !== 'serve' || this.tray.length >= TRAY_MAX || this.customer.missing.includes(v))
      return false;
    this.tray.push({ id: ++this.seq, v });
    return true;
  }

  take(id: number): boolean {
    if (this.phase !== 'serve') return false;
    const n = this.tray.length;
    this.tray = this.tray.filter((x) => x.id !== id);
    return this.tray.length < n;
  }

  clear(): void {
    if (this.phase === 'serve') this.tray = [];
  }

  /** The cat swipes one piece off the tray; which one is up to the caller (0–1). */
  swipe(at: number): number | null {
    if (this.phase !== 'serve' || !this.tray.length) return null;
    const [gone] = this.tray.splice(Math.min(this.tray.length - 1, Math.floor(at * this.tray.length)), 1);
    return gone!.v;
  }

  serve(): Ev[] {
    if (this.phase !== 'serve' || !this.tray.length) return [];
    const c = this.customer;
    const diff = sum(this.tray.map((x) => x.v)) - this.change;
    if (diff !== 0) {
      this.annoy();
      return [{ type: 'wrong', diff }, ...this.step(0)];
    }
    if (c.fake) {
      this.streak = 0;
      this.pay(-FAKE_LOSS);
      this.leave('happy');
      return [{ type: 'fooled' }];
    }
    const neat =
      this.tray.length ===
      breakDown(
        this.change,
        DRAWER.filter((v) => !c.missing.includes(v)),
      ).length;
    this.grow();
    const pts = points(this.left / c.patienceMs, this.streak, c.kind) + (neat ? NEAT_BONUS : 0);
    this.pay(pts);
    this.served++;
    this.leave('happy');
    return [{ type: 'right', pts, neat }];
  }

  /** Call the note a forgery. */
  reject(): Ev[] {
    if (this.phase !== 'serve') return [];
    if (!this.customer.fake) {
      this.annoy();
      return [{ type: 'accused' }, ...this.step(0)];
    }
    this.grow();
    this.pay(FAKE_BONUS);
    this.served++;
    this.leave('caught');
    return [{ type: 'caught', pts: FAKE_BONUS }];
  }

  private annoy() {
    this.streak = 0;
    this.left -= this.customer.patienceMs * WRONG_COST;
  }

  private grow() {
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
  }

  private pay(n: number) {
    this.score = Math.max(0, this.score + n);
  }

  private leave(how: 'happy' | 'angry' | 'caught') {
    this.phase = how;
    this.out = OUT_MS;
  }
}
