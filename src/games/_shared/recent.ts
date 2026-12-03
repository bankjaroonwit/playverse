import type { SeededRng } from '@/core/services';

/**
 * "Recently seen" memory so content (quiz questions, drawing words) doesn't repeat
 * from one game to the next. Stored per game in localStorage; failures (private mode,
 * full storage) just mean no memory — never an error.
 */
const PREFIX = 'playverse.recent.';

export function loadRecent(key: string): string[] {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Append ids (newest last) and keep at most `cap` entries. */
export function rememberRecent(key: string, ids: readonly string[], cap: number): void {
  try {
    const next = [...loadRecent(key).filter((id) => !ids.includes(id)), ...ids].slice(-cap);
    localStorage.setItem(PREFIX + key, JSON.stringify(next));
  } catch {
    /* no memory available */
  }
}

/**
 * Pick `count` items, preferring ones not in `recent`. When fresh items run out the
 * oldest-seen ones come back first. Pure apart from the rng.
 */
export function pickFresh<T extends { id: string }>(
  rng: SeededRng,
  bank: readonly T[],
  count: number,
  recent: readonly string[],
): T[] {
  const order = new Map(recent.map((id, i) => [id, i]));
  const fresh = rng.shuffle(bank.filter((x) => !order.has(x.id)));
  const seen = bank.filter((x) => order.has(x.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return [...fresh, ...seen].slice(0, Math.min(count, bank.length));
}
