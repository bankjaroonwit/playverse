import type { SeededRng } from '@/core/services';

/**
 * Mystery Auction: every player secretly sees one item in a closed box, everyone talks
 * (and lies), then the price falls until somebody buys. Pure rules, unit-tested.
 */

export interface Item {
  id: string;
  emoji: string;
  th: string;
  en: string;
  value: number;
}

const I = (id: string, emoji: string, th: string, en: string, value: number): Item => ({
  id,
  emoji,
  th,
  en,
  value,
});

export const ITEMS: readonly Item[] = [
  I('diamond', '💎', 'เพชร', 'Diamond', 70),
  I('crown', '👑', 'มงกุฎ', 'Crown', 60),
  I('gold', '🥇', 'ทองแท่ง', 'Gold medal', 50),
  I('console', '🎮', 'เครื่องเกม', 'Game console', 40),
  I('phone', '📱', 'มือถือใหม่', 'New phone', 30),
  I('guitar', '🎸', 'กีตาร์', 'Guitar', 25),
  I('teddy', '🧸', 'ตุ๊กตาหมี', 'Teddy bear', 15),
  I('noodles', '🍜', 'บะหมี่', 'Noodles', 10),
  I('sock', '🧦', 'ถุงเท้าเหม็น', 'Smelly sock', -10),
  I('fish', '🐟', 'ปลาเน่า', 'Rotten fish', -20),
  I('spider', '🕷️', 'แมงมุม', 'Spider', -30),
  I('ghost', '👻', 'ผีสิง', 'Ghost', -40),
  I('bomb', '💣', 'ระเบิด', 'Bomb', -50),
];

export const START_COINS = 100;
/** Pocket money for everyone before each box, so nobody is ever out of the game. */
export const INCOME = 20;
/** What everyone else gets when the buyer loses money: lying has to pay. */
export const TRICK_BONUS = 10;
export const MAX_ITEMS = 4;
export const DROP_MS = 14_000;

export interface Mods {
  /** "Swap": one item is replaced after everyone has looked. */
  swap: boolean;
  /** "Blindfold": one player sees nothing (and nobody else is told). */
  blind: boolean;
  /** "Wild price": the price stalls and plunges. */
  wild: boolean;
  /** "Golden box": some boxes count double, for better or worse. */
  gold: boolean;
}

export interface Box {
  items: Item[];
  /** Per seat: which item they see, or null when blindfolded. */
  sees: (number | null)[];
  gold: boolean;
  /** Swap: which item is replaced after the talk, and by what. */
  swap: { index: number; item: Item } | null;
  /** Wild price: share of the start price left at evenly spaced moments. */
  curve: number[];
}

/** Three players see three items; from four players up there are four, so some see the same one. */
export function itemCount(players: number): number {
  return Math.max(2, Math.min(MAX_ITEMS, players));
}

export function makeBox(rng: SeededRng, players: number, mods: Mods): Box {
  const n = itemCount(players);
  // Boxes lean rich, mixed or junk: the price is only worth arguing about if they differ.
  const goodShare = rng.pick([0.85, 0.6, 0.6, 0.3]);
  const good = rng.shuffle(ITEMS.filter((i) => i.value > 0));
  const bad = rng.shuffle(ITEMS.filter((i) => i.value < 0));
  const pile = Array.from({ length: n + 1 }, () => (rng.chance(goodShare) ? good.pop()! : bad.pop()!));
  const items = pile.slice(0, n);
  const order = rng.shuffle(items.map((_, i) => i));
  const seats = rng.shuffle(Array.from({ length: players }, (_, i) => i));
  const sees = Array<number | null>(players).fill(null);
  seats.forEach((seat, i) => (sees[seat] = order[i % n]!));
  if (mods.blind) sees[rng.int(0, players - 1)] = null;
  return {
    items,
    sees,
    gold: mods.gold && rng.chance(0.4),
    swap: mods.swap ? { index: rng.int(0, n - 1), item: pile[n]! } : null,
    curve: mods.wild ? wildCurve(rng) : [1, 0],
  };
}

function wildCurve(rng: SeededRng): number[] {
  const steps = rng.shuffle([0, 0, 1, 1, 2, 4, 5, 7]);
  const total = steps.reduce((a, b) => a + b, 0);
  let left = total;
  return [1, ...steps.map((s) => (left -= s) / total)];
}

/** The box as it is sold: after the swap, if there is one. */
export function finalItems(box: Box): Item[] {
  return box.items.map((it, i) => (box.swap?.index === i ? box.swap.item : it));
}

export function boxValue(box: Box, shown = Number.POSITIVE_INFINITY): number {
  const sum = finalItems(box)
    .slice(0, shown)
    .reduce((a, i) => a + i.value, 0);
  return sum * (box.gold ? 2 : 1);
}

/** Opening price: what the richest player could pay, within reason. */
export function startPrice(coins: readonly number[], gold: boolean): number {
  return Math.max(40, Math.min(gold ? 300 : 180, Math.max(...coins)));
}

/** Price after `ms` of falling; 0 means nobody bought it. */
export function priceAt(start: number, ms: number, curve: readonly number[]): number {
  const k = Math.max(0, Math.min(1, ms / DROP_MS)) * (curve.length - 1);
  const i = Math.min(curve.length - 2, Math.floor(k));
  const share = curve[i]! + (curve[i + 1]! - curve[i]!) * (k - i);
  return Math.max(0, Math.ceil(start * share - 1e-9));
}

/**
 * Coins after a sale. The buyer pays the price and gets what is inside (never below 0);
 * if that lost money, everyone else pockets the trick bonus.
 */
export function settle(
  coins: Readonly<Record<string, number>>,
  buyer: string | null,
  price: number,
  value: number,
): Record<string, number> {
  if (buyer === null) return { ...coins };
  const profit = value - price;
  return Object.fromEntries(
    Object.entries(coins).map(([id, c]) => [
      id,
      id === buyer ? Math.max(0, c + profit) : c + (profit < 0 ? TRICK_BONUS : 0),
    ]),
  );
}
