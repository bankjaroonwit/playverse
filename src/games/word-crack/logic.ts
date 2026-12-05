import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';
import { tiles } from '../_shared/graphemes';
import { WORDS } from '../word-scramble/content/words';
import { EXTRA } from '../forehead-guess/content/extra';
import { ANSWERS, GUESSES } from './content/en';
import { TH_WORDS } from './content/th';

/**
 * Word Crack rules (pure, unit-tested). See README.md.
 * Guess the secret word; every tile says whether its letter is in the right place
 * (hit), somewhere else in the word (near) or not in it at all (miss). English words
 * have five letters; Thai words have 4–6 tiles (a tile is a letter with the vowels and
 * tone marks that sit on it).
 */
export type Lang = 'th' | 'en';
export type Mark = 'hit' | 'near' | 'miss';
export type Style = 'solo' | 'same' | 'setter' | 'board';

/** One step of the session: someone sets a word, or someone (everyone, on a shared board) guesses. */
export type Step =
  | { kind: 'set'; round: number; setter: number; solver: number }
  | { kind: 'play'; round: number; player: number | null; setter?: number; lastOfRound: boolean };

export const EN_LENGTH = 5;
export const TH_MIN = 4;
export const TH_MAX = 6;
/** Points for whoever cracks the shared board in the "one board" style. */
export const BOARD_POINTS = 3;
/** Points for the setter when nobody cracks their word. */
export const SETTER_POINTS = 2;

const THAI_ONLY = /^[ก-๎]+$/;
/** A Thai consonant (ก–ฮ): every real word has at least one. */
const THAI_CONSONANT = /[ก-ฮ]/;

const words = (block: string) => block.split(/\s+/).filter(Boolean);

export const EN_ANSWERS: readonly string[] = [
  ...new Set(
    words(ANSWERS)
      .map((w) => w.toUpperCase())
      .filter((w) => /^[A-Z]{5}$/.test(w)),
  ),
];
export const EN_ALLOWED: ReadonlySet<string> = new Set([
  ...EN_ANSWERS,
  ...words(GUESSES)
    .map((w) => w.toUpperCase())
    .filter((w) => /^[A-Z]{5}$/.test(w)),
]);

function thaiAnswers(): string[] {
  const all = [...words(TH_WORDS), ...WORDS.th.map((w) => w.word), ...EXTRA.th.map((w) => w.word)];
  return [...new Set(all.map((w) => w.trim()))].filter((w) => {
    const n = tiles(w).length;
    return THAI_ONLY.test(w) && n >= TH_MIN && n <= TH_MAX;
  });
}

let thCache: string[] | null = null;
export function answers(lang: Lang): readonly string[] {
  if (lang === 'en') return EN_ANSWERS;
  thCache ??= thaiAnswers();
  return thCache;
}

/** The tiles of a word as the board shows them. */
export function split(word: string, lang: Lang): string[] {
  return lang === 'en' ? [...word.toUpperCase()] : tiles(word);
}

/**
 * Colour a guess against the answer (both as tiles). Hits first; then each remaining
 * answer tile can mark one matching guess tile as near, so repeated letters are only
 * marked as often as they appear in the answer.
 */
export function score(guess: readonly string[], answer: readonly string[]): Mark[] {
  const marks: Mark[] = guess.map((g, i) => (g === answer[i] ? 'hit' : 'miss'));
  const left = new Map<string, number>();
  answer.forEach((a, i) => {
    if (marks[i] !== 'hit') left.set(a, (left.get(a) ?? 0) + 1);
  });
  guess.forEach((g, i) => {
    if (marks[i] === 'hit') return;
    const n = left.get(g) ?? 0;
    if (n > 0) {
      marks[i] = 'near';
      left.set(g, n - 1);
    }
  });
  return marks;
}

export const solved = (marks: readonly Mark[]) => marks.length > 0 && marks.every((m) => m === 'hit');

const RANK: Record<Mark, number> = { miss: 0, near: 1, hit: 2 };

/**
 * Key colours for the keyboard. English: the best mark each letter got. Thai keys are
 * single characters (a tile can hold several), so a character is a hit when it sits in
 * a hit tile, near when it appears anywhere in the answer, and a miss otherwise.
 */
export function keyHints(
  rows: readonly { guess: readonly string[]; marks: readonly Mark[] }[],
  answer: readonly string[],
  lang: Lang,
): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  const bump = (k: string, m: Mark) => {
    if (out[k] === undefined || RANK[m] > RANK[out[k]!]) out[k] = m;
  };
  if (lang === 'en') {
    for (const r of rows) r.guess.forEach((g, i) => bump(g, r.marks[i]!));
    return out;
  }
  const inAnswer = new Set(answer.join(''));
  for (const r of rows) {
    r.guess.forEach((tile, i) => {
      for (const ch of tile) bump(ch, r.marks[i] === 'hit' ? 'hit' : inAnswer.has(ch) ? 'near' : 'miss');
    });
  }
  return out;
}

export type Problem = 'short' | 'long' | 'notWord' | 'notThai' | 'keepHit' | 'useNear';

/** Why a guess can't be played, or null when it can. */
export function checkGuess(
  guess: readonly string[],
  length: number,
  lang: Lang,
  hard: boolean,
  rows: readonly { guess: readonly string[]; marks: readonly Mark[] }[],
): Problem | null {
  if (guess.length < length) return 'short';
  if (guess.length > length) return 'long';
  const word = guess.join('');
  if (lang === 'en' && !EN_ALLOWED.has(word)) return 'notWord';
  if (lang === 'th' && (!THAI_ONLY.test(word) || !THAI_CONSONANT.test(word))) return 'notThai';
  if (!hard) return null;
  for (const r of rows) {
    for (let i = 0; i < r.guess.length; i++)
      if (r.marks[i] === 'hit' && guess[i] !== r.guess[i]) return 'keepHit';
    const pool = [...guess];
    for (let i = 0; i < r.guess.length; i++) {
      if (r.marks[i] !== 'near') continue;
      const at = pool.indexOf(r.guess[i]!);
      if (at < 0) return 'useNear';
      pool.splice(at, 1);
    }
  }
  return null;
}

/** A word a player typed as the secret for someone else: same checks as a guess. */
export function checkSecret(word: readonly string[], lang: Lang): Problem | null {
  if (lang === 'en') return checkGuess(word, EN_LENGTH, 'en', false, []);
  if (word.length < TH_MIN) return 'short';
  if (word.length > TH_MAX) return 'long';
  return checkGuess(word, word.length, 'th', false, []);
}

/** Points for cracking a word on try `tries` (1-based) out of `max`; 0 when not cracked. */
export function points(tries: number | null, max: number): number {
  return tries === null ? 0 : Math.max(1, max + 1 - tries);
}

/** Append one character to the typed text, keeping at most `length` tiles. */
export function typeChar(text: string, ch: string, length: number, lang: Lang): string {
  const next = lang === 'en' ? (text + ch).toUpperCase() : text + ch;
  return split(next, lang).length > length ? text : next;
}

/** Remove the last character (Thai: one mark at a time, so a wrong tone can be fixed). */
export function backspace(text: string): string {
  return [...text].slice(0, -1).join('');
}

export function pickAnswers(rng: SeededRng, lang: Lang, count: number, recent: readonly string[]): string[] {
  const bank = answers(lang);
  const order = new Map(recent.map((w, i) => [w, i]));
  const fresh = rng.shuffle(bank.filter((w) => !order.has(w)));
  const seen = bank.filter((w) => order.has(w)).sort((a, b) => order.get(a)! - order.get(b)!);
  return [...fresh, ...seen].slice(0, count);
}

export function buildResult(totals: Readonly<Record<string, number>>, cracked: number): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats: { wordsCracked: cracked } };
}

/** The order of the session for each style. */
export function planSteps(style: Style, rounds: number, players: number): Step[] {
  const out: Step[] = [];
  for (let r = 0; r < rounds; r++) {
    if (style === 'solo') out.push({ kind: 'play', round: r, player: 0, lastOfRound: true });
    else if (style === 'board') out.push({ kind: 'play', round: r, player: null, lastOfRound: true });
    else if (style === 'same') {
      for (let p = 0; p < players; p++)
        out.push({ kind: 'play', round: r, player: p, lastOfRound: p === players - 1 });
    } else {
      for (let s = 0; s < players; s++) {
        const solver = (s + 1) % players;
        out.push({ kind: 'set', round: r, setter: s, solver });
        out.push({ kind: 'play', round: r, player: solver, setter: s, lastOfRound: true });
      }
    }
  }
  return out;
}
