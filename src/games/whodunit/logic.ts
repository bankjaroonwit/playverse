import type { SeededRng } from '@/core/services';

export const SUSPECTS = 12;
export const CLUES = 6;
export const TOP = 600;
export const STEP = 100;
export const SPEED_BONUS = 50;

export const VALUES = {
  hair: ['short', 'long', 'curly', 'pigtails', 'bald'],
  hairColor: ['black', 'brown', 'blond', 'red', 'white'],
  glasses: ['yes', 'no'],
  hat: ['yes', 'no'],
  beard: ['yes', 'no'],
  earring: ['yes', 'no'],
  shirt: ['red', 'blue', 'green', 'yellow'],
  mood: ['smile', 'grumpy', 'shocked'],
} as const;
export type Key = keyof typeof VALUES;
export const KEYS = Object.keys(VALUES) as Key[];

/** A face. `skin` and `style` only change the drawing: they are never a clue. */
export type Suspect = Record<Key, string> & { skin: number; style: number };

export interface Clue {
  key: Key;
  value: string;
  /** "NOT value" (only for features with more than two values). */
  not: boolean;
  /** Told by a lying witness. */
  lie?: boolean;
  /** About a hat or glasses while the culprit is in disguise: proves nothing. */
  shaky?: boolean;
}

export interface Mods {
  liar: boolean;
  disguise: boolean;
}

export type CaseMods = Mods & { blur: boolean; rush: boolean };

export interface Case {
  suspects: Suspect[];
  culprit: number;
  clues: Clue[];
  /** What the culprit changed after the crime. */
  changed: Key[];
  /** Clues open from the start. */
  start: number;
}

export type Level = 0 | 1 | 2;

/** How many suspects are left after each useful clue. The same for everyone in a round, so it is fair. */
const PROFILE: Record<Level, number[]> = {
  0: [6, 3, 1, 1, 1, 1],
  1: [7, 4, 2, 1, 1, 1],
  2: [8, 5, 3, 2, 1, 1],
};
const DISGUISE_PROFILE: Record<Level, number[]> = { 0: [6, 3, 1, 1], 1: [7, 4, 2, 1], 2: [8, 5, 3, 1] };
/** With a liar only the last clues settle it, so cases are picked to come close to this. */
const LIAR_PROFILE: Record<Level, number[]> = {
  0: [12, 9, 5, 3, 1, 1],
  1: [12, 10, 6, 4, 2, 1],
  2: [12, 10, 8, 5, 3, 1],
};
/** Chance that another suspect shares each feature with the culprit. */
const LIKENESS: Record<Level, number> = { 0: 0.15, 1: 0.25, 2: 0.35 };

export const levelOf = (round: number, rounds: number): Level =>
  Math.min(2, Math.floor((round * 3) / rounds)) as Level;

export const startClues = (m: Mods) => (m.liar ? 3 : m.disguise ? 2 : 1);

/** Points for a right accusation with `shown` clues open. */
export const worth = (c: Pick<Case, 'start'>, shown: number) => TOP - STEP * (shown - c.start);

/** Race: clues open by themselves, evenly, with a double wait after the last one. */
export const raceShown = (elapsedMs: number, limitMs: number, start: number) =>
  Math.min(CLUES, start + Math.floor((elapsedMs * (CLUES - start + 2)) / limitMs));

export const speedBonus = (leftMs: number, limitMs: number) =>
  Math.round(SPEED_BONUS * Math.max(0, Math.min(1, leftMs / limitMs)));

export function fits(s: Suspect, c: Clue): boolean {
  // A bald head has no hair colour to match.
  if (c.key === 'hairColor' && s.hair === 'bald') return false;
  return (s[c.key] === c.value) !== c.not;
}

/** Suspects who can still be the culprit, knowing which troublemakers are on. */
export function possible(c: Case, shown: number, mods: Mods): number[] {
  const open = c.clues.slice(0, shown).filter((x) => !x.shaky);
  return c.suspects.flatMap((s, i) => {
    const misses = open.filter((x) => !fits(s, x)).length;
    if (!mods.liar) return misses === 0 ? [i] : [];
    return misses === 1 || (misses === 0 && shown < CLUES) ? [i] : [];
  });
}

const key = (s: Suspect) => KEYS.map((k) => (k === 'hairColor' && s.hair === 'bald' ? '-' : s[k])).join();

function makeFace(rng: SeededRng, like: Suspect | null, likeness: number): Suspect {
  const s = { skin: rng.int(0, 3), style: rng.int(0, 5) } as Suspect;
  for (const k of KEYS) s[k] = like && rng.chance(likeness) ? like[k] : rng.pick([...VALUES[k]]);
  return s;
}

function lineUp(rng: SeededRng, level: Level): { suspects: Suspect[]; culprit: number } {
  const bad = makeFace(rng, null, 0);
  const suspects = [bad];
  const seen = new Set([key(bad)]);
  while (suspects.length < SUSPECTS) {
    const s = makeFace(rng, bad, LIKENESS[level]);
    if (seen.has(key(s))) continue;
    seen.add(key(s));
    suspects.push(s);
  }
  const mixed = rng.shuffle(suspects);
  return { suspects: mixed, culprit: mixed.indexOf(bad) };
}

/** Everything a witness could truthfully (or falsely) say about a suspect. */
function statements(s: Suspect, keys: readonly Key[], truth: boolean): Clue[] {
  return keys.flatMap((k) =>
    VALUES[k].flatMap((value) => {
      const all: Clue[] = [{ key: k, value, not: false }];
      if (VALUES[k].length > 2 && k !== 'hairColor') all.push({ key: k, value, not: true });
      return all.filter((c) => fits(s, c) === truth);
    }),
  );
}

/** True clues that leave exactly `profile[i]` suspects after clue i, or null if this line-up can't. */
function honest(
  rng: SeededRng,
  suspects: Suspect[],
  bad: Suspect,
  keys: readonly Key[],
  profile: number[],
): Clue[] | null {
  let left = suspects;
  let free = [...keys];
  const out: Clue[] = [];
  for (const n of profile) {
    const ok = statements(bad, free, true).filter((c) => left.filter((s) => fits(s, c)).length === n);
    if (!ok.length) return null;
    const c = rng.pick(ok);
    out.push(c);
    left = left.filter((s) => fits(s, c));
    free = free.filter((k) => k !== c.key);
  }
  return out;
}

/** One lie among true clues, still leaving a single suspect who misses exactly one of them. */
function withLie(
  rng: SeededRng,
  suspects: Suspect[],
  bad: Suspect,
  keys: readonly Key[],
  n: number,
): Clue[] | null {
  const picked = rng.shuffle([...keys]).slice(0, n);
  const lieAt = rng.int(0, n - 1);
  const out: Clue[] = [];
  for (const [i, k] of picked.entries()) {
    const pool = statements(bad, [k], i !== lieAt);
    if (!pool.length) return null;
    const c = rng.pick(pool);
    out.push(i === lieAt ? { ...c, lie: true } : c);
  }
  return suspects.every((s) => s === bad || out.filter((c) => !fits(s, c)).length >= 2) ? out : null;
}

export function makeCase(rng: SeededRng, level: Level, mods: Mods): Case {
  const start = startClues(mods);
  const props: readonly Key[] = ['hat', 'glasses'];
  const keys = mods.disguise ? KEYS.filter((k) => !props.includes(k)) : KEYS;
  let best: Case | null = null;
  let bestOff = Infinity;
  let valid = 0;
  for (let tries = 0; tries < 20_000; tries++) {
    const { suspects, culprit } = lineUp(rng, level);
    const bad = suspects[culprit]!;
    let clues: Clue[] | null;
    if (mods.liar) clues = withLie(rng, suspects, bad, keys, mods.disguise ? CLUES - 1 : CLUES);
    else clues = honest(rng, suspects, bad, keys, (mods.disguise ? DISGUISE_PROFILE : PROFILE)[level]);
    if (!clues) continue;

    let changed: Key[] = [];
    if (mods.disguise) {
      // The witness describes the culprit before the change, so these clues mislead.
      const order = rng.shuffle([...props]);
      changed = rng.chance(0.35) ? order : [order[0]!];
      const about = (k: Key): Clue => ({
        key: k,
        value: changed.includes(k) ? (bad[k] === 'yes' ? 'no' : 'yes') : bad[k],
        not: false,
        shaky: true,
      });
      clues.splice(rng.int(0, 1), 0, about(order[0]!));
      if (!mods.liar) clues.splice(3, 0, about(order[1]!));
    }

    const made: Case = { suspects, culprit, clues, changed, start };
    if (!mods.liar) return made;
    const off = LIAR_PROFILE[level].reduce(
      (sum, n, i) => sum + (i + 1 < start ? 0 : Math.abs(possible(made, i + 1, mods).length - n)),
      0,
    );
    if (off < bestOff) [best, bestOff] = [made, off];
    if (bestOff === 0 || ++valid >= 12) break;
  }
  if (!best) throw new Error('whodunit: no solvable case found');
  return best;
}
