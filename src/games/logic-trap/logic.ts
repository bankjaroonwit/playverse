import type { Locale } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';

/**
 * Logic Trap rules (pure, unit-tested). See README.md.
 * Rapid-fire rule cards: "tap the one that is NOT red", "tap the word written in BLUE
 * ink", "don't tap anything!"… Every puzzle has exactly one right answer, and some come
 * with a hint that may be lying.
 */
export const COLORS = ['red', 'blue', 'green', 'yellow'] as const;
export type Color = (typeof COLORS)[number];
export const SHAPES = ['circle', 'square', 'triangle', 'star'] as const;
export type Shape = (typeof SHAPES)[number];

export const COLOR_HEX: Record<Color, string> = {
  red: '#e63946',
  blue: '#1d6fe0',
  green: '#2a9d55',
  yellow: '#e0a800',
};
export const COLOR_NAME: Record<Locale, Record<Color, string>> = {
  th: { red: 'แดง', blue: 'น้ำเงิน', green: 'เขียว', yellow: 'เหลือง' },
  en: { red: 'RED', blue: 'BLUE', green: 'GREEN', yellow: 'YELLOW' },
};
const SHAPE_NAME: Record<Locale, Record<Shape, string>> = {
  th: { circle: 'วงกลม', square: 'สี่เหลี่ยม', triangle: 'สามเหลี่ยม', star: 'ดาว' },
  en: { circle: 'circle', square: 'square', triangle: 'triangle', star: 'star' },
};

export interface Card {
  shape: Shape;
  color: Color;
  num: number;
  /** Stroop cards show a colour WORD (in `color` ink) instead of a shape. */
  word?: Color;
}

export type Kind = 'color' | 'not' | 'max' | 'min' | 'even' | 'odd' | 'stroop' | 'wait';

export interface Puzzle {
  kind: Kind;
  text: string;
  cards: Card[];
  /** Index of the right card, or -1 when the right move is not to tap at all. */
  answer: number;
  /** Optional hint (card index it points at); it may be a lie. */
  hint: number | null;
}

const others = <T>(all: readonly T[], not: T) => all.filter((x) => x !== not);
const randCard = (rng: SeededRng): Card => ({
  shape: rng.pick(SHAPES),
  color: rng.pick(COLORS),
  num: rng.int(1, 9),
});

/** Which kinds may appear `elapsedMs` into a run (the nasty ones unlock later). */
export function kindsAt(elapsedMs: number): Kind[] {
  const k: Kind[] = ['color', 'not', 'max', 'min', 'even'];
  if (elapsedMs > 6_000) k.push('odd', 'stroop', 'stroop');
  if (elapsedMs > 10_000) k.push('wait');
  return k;
}

export function makePuzzle(
  rng: SeededRng,
  locale: Locale,
  elapsedMs: number,
  opts: { liars: boolean } = { liars: false },
): Puzzle {
  const kind = rng.pick(kindsAt(elapsedMs));
  const at = rng.int(0, 3);
  const name = COLOR_NAME[locale];
  const th = locale === 'th';
  let cards: Card[] = Array.from({ length: 4 }, () => randCard(rng));
  let answer = at;
  let text = '';

  switch (kind) {
    case 'color': {
      const x = rng.pick(COLORS);
      cards = cards.map((c, i) => ({ ...c, color: i === at ? x : rng.pick(others(COLORS, x)) }));
      text = th ? `แตะสี${name[x]}` : `Tap the ${name[x]} one`;
      break;
    }
    case 'not': {
      const x = rng.pick(COLORS);
      const y = rng.pick(others(COLORS, x));
      cards = cards.map((c, i) => ({ ...c, color: i === at ? y : x }));
      text = th ? `แตะอันที่ "ไม่ใช่" สี${name[x]}` : `Tap the one that is NOT ${name[x]}`;
      break;
    }
    case 'max':
    case 'min': {
      const nums = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4);
      cards = cards.map((c, i) => ({ ...c, num: nums[i]! }));
      const best = kind === 'max' ? Math.max(...nums) : Math.min(...nums);
      answer = nums.indexOf(best);
      text = th
        ? kind === 'max'
          ? 'แตะเลขที่มากที่สุด'
          : 'แตะเลขที่น้อยที่สุด'
        : kind === 'max'
          ? 'Tap the BIGGEST number'
          : 'Tap the SMALLEST number';
      break;
    }
    case 'even': {
      cards = cards.map((c, i) => ({
        ...c,
        num: i === at ? rng.pick([2, 4, 6, 8]) : rng.pick([1, 3, 5, 7, 9]),
      }));
      text = th ? 'แตะเลขคู่' : 'Tap the EVEN number';
      break;
    }
    case 'odd': {
      const s = rng.pick(SHAPES);
      const t = rng.pick(others(SHAPES, s));
      cards = cards.map((c, i) => ({ ...c, shape: i === at ? t : s }));
      text = th ? 'แตะอันที่ไม่เข้าพวก' : 'Tap the odd one out';
      break;
    }
    case 'stroop': {
      // Every card shows a colour word in a different ink; ask for the INK.
      const inks = rng.shuffle([...COLORS]);
      const words = derange(rng, inks);
      cards = cards.map((c, i) => ({ ...c, color: inks[i]!, word: words[i]! }));
      const x = inks[at]!;
      text = th ? `แตะคำที่เขียนด้วย "หมึก" สี${name[x]}` : `Tap the word written in ${name[x]} INK`;
      break;
    }
    case 'wait': {
      answer = -1;
      const s = rng.pick(SHAPES);
      text = th
        ? `ห้ามแตะอะไรเลย! (แม้แต่${SHAPE_NAME.th[s]})`
        : `Don't tap anything! (not even the ${SHAPE_NAME.en[s]})`;
      break;
    }
  }

  // Sometimes a "helpful" hint appears. Half of them lie (always with the liars modifier).
  let hint: number | null = null;
  if (answer >= 0 && rng.chance(opts.liars ? 0.6 : 0.3)) {
    const lie = opts.liars || rng.chance(0.5);
    hint = lie ? rng.pick([0, 1, 2, 3].filter((i) => i !== answer)) : answer;
  }
  return { kind, text, cards, answer, hint };
}

/** Shuffle so that no element stays in place (a derangement). */
export function derange<T>(rng: SeededRng, items: readonly T[]): T[] {
  for (let i = 0; i < 50; i++) {
    const s = rng.shuffle(items);
    if (s.every((x, k) => x !== items[k])) return s;
  }
  return [...items.slice(1), items[0]!];
}

/** Seconds allowed per puzzle: 4.5 → 2.4 as the run goes on (×0.75 when fast). */
export function puzzleTime(elapsedMs: number, fast: boolean): number {
  return Math.max(2400, 4500 - elapsedMs / 20) * (fast ? 0.75 : 1);
}

/** Right answer: 100 + up to 60 for speed, +10% per streak (max ×2). Wrong: −50. */
export function answerPoints(correct: boolean, remainingRatio: number, streak: number): number {
  if (!correct) return -50;
  const base = 100 + 60 * Math.min(1, Math.max(0, remainingRatio));
  return Math.round(base * Math.min(2, 1 + 0.1 * streak));
}
