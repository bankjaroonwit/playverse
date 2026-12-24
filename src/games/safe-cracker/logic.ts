import type { SeededRng } from '@/core/services';

export type Difficulty = 'easy' | 'normal' | 'hard';
/** Gems are numbered from 0. */
export type Code = readonly number[];
/** `exact`: right gem in the right slot. `near`: right gem, wrong slot. */
export interface Clue {
  exact: number;
  near: number;
}
export interface Rules {
  slots: number;
  gems: number;
  repeats: boolean;
}
export const RULES: Record<Difficulty, Rules> = {
  easy: { slots: 4, gems: 6, repeats: false },
  normal: { slots: 4, gems: 6, repeats: true },
  hard: { slots: 5, gems: 8, repeats: true },
};
export const TRIES = 10;
/** With "sliding code": the code moves one slot to the right after this many guesses. */
export const SHIFT_AFTER = 4;
/** With "lying safe": the single lie is told in one of the first guesses. */
export const LIE_WITHIN = 5;
export const ALARM_MS = 15_000;
/** With "fading ink": how many of the latest guesses stay readable. */
export const INK_ROWS = 3;

export interface Safe {
  rules: Rules;
  code: Code;
  shifts: boolean;
  /** Guess (from 0) whose clue is false, and what picks the lie; null for an honest safe. */
  lie: { at: number; pick: number } | null;
}

export function makeSafe(
  rng: SeededRng,
  difficulty: Difficulty,
  mods: { liar: boolean; shift: boolean },
): Safe {
  const rules = RULES[difficulty];
  const all = Array.from({ length: rules.gems }, (_, i) => i);
  const code = rules.repeats
    ? Array.from({ length: rules.slots }, () => rng.int(0, rules.gems - 1))
    : rng.shuffle(all).slice(0, rules.slots);
  return {
    rules,
    code,
    shifts: mods.shift,
    lie: mods.liar ? { at: rng.int(0, LIE_WITHIN - 1), pick: rng.int(0, 999) } : null,
  };
}

export function compare(code: Code, guess: Code): Clue {
  let exact = 0;
  const left: Record<number, number> = {};
  code.forEach((g, i) => {
    if (guess[i] === g) exact++;
    else left[g] = (left[g] ?? 0) + 1;
  });
  let near = 0;
  guess.forEach((g, i) => {
    if (code[i] !== g && left[g]) {
      left[g]--;
      near++;
    }
  });
  return { exact, near };
}

const slide = (c: Code): Code => c.map((_, i) => c[(i + c.length - 1) % c.length]!);

/** The code in force for guess number `i` (from 0). */
export const codeAt = (safe: Pick<Safe, 'code' | 'shifts'>, i: number): Code =>
  safe.shifts && i >= SHIFT_AFTER ? slide(safe.code) : safe.code;

/** A believable wrong clue: one step from the truth, never "open" and never impossible. */
export function falseClue(truth: Clue, slots: number, pick: number): Clue {
  const options = [
    { exact: truth.exact + 1, near: truth.near },
    { exact: truth.exact - 1, near: truth.near },
    { exact: truth.exact, near: truth.near + 1 },
    { exact: truth.exact, near: truth.near - 1 },
    { exact: truth.exact + 1, near: truth.near - 1 },
    { exact: truth.exact - 1, near: truth.near + 1 },
  ].filter(
    (c) =>
      c.exact >= 0 &&
      c.near >= 0 &&
      c.exact < slots &&
      c.exact + c.near <= slots &&
      // All but one in place and the last merely misplaced cannot happen.
      !(c.exact === slots - 1 && c.near === 1),
  );
  return options[pick % options.length]!;
}

/** What the safe answers to guess number `i`. The right code always opens it. */
export function answer(safe: Safe, guess: Code, i: number): Clue {
  const truth = compare(codeAt(safe, i), guess);
  return safe.lie?.at === i && truth.exact < safe.rules.slots
    ? falseClue(truth, safe.rules.slots, safe.lie.pick)
    : truth;
}

export const isOpen = (safe: Safe, c: Clue) => c.exact === safe.rules.slots;

/** Every code the rules allow. */
export function allCodes({ slots, gems, repeats }: Rules): Code[] {
  let out: number[][] = [[]];
  for (let s = 0; s < slots; s++)
    out = out.flatMap((c) =>
      Array.from({ length: gems }, (_, g) => g)
        .filter((g) => repeats || !c.includes(g))
        .map((g) => [...c, g]),
    );
  return out;
}

/** Codes still possible after a guess and its (true) clue. */
export const narrow = (codes: readonly Code[], shifts: boolean, guess: Code, clue: Clue, i: number): Code[] =>
  codes.filter((code) => {
    const c = compare(codeAt({ code, shifts }, i), guess);
    return c.exact === clue.exact && c.near === clue.near;
  });

export const PTS_OPEN = 100;
export const PTS_PER_TRY = 60;
/** Opening pays 100 plus 60 per unused guess plus up to 50 for time; failing pays a little for the best guess. */
export function pointsFor(opened: boolean, used: number, bestExact: number, timeLeft: number): number {
  if (!opened) return bestExact * 15;
  return PTS_OPEN + PTS_PER_TRY * (TRIES - used) + Math.round(50 * Math.min(1, Math.max(0, timeLeft)));
}

/** How good an opening was: 0 legend … 3 just made it. */
export const rankOf = (used: number) => (used <= 3 ? 0 : used <= 5 ? 1 : used <= 7 ? 2 : 3);
