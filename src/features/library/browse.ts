import type { GameManifest } from '@/core/game/contract';
import { fitsPlayerCount } from '@/core/session';

/** Library sort orders. `picked` keeps the registry order. */
export const SORTS = ['picked', 'newest', 'mostPlayed', 'recent', 'name', 'shortest'] as const;
export type Sort = (typeof SORTS)[number];

/** Player-count filter: the chips go 1..5 and then 6+ (games that take six or more). */
export const PLAYER_CHIPS = [1, 2, 3, 4, 5, 6] as const;

export interface BrowseQuery {
  text: string;
  category: string | 'all';
  players: number | null;
  favoritesOnly: boolean;
  sort: Sort;
}

export interface BrowseData {
  favorites: readonly string[];
  stats: ReadonlyMap<string, { count: number; lastAt: number }>;
  /** Display name in the current language, used for name sort. */
  name: (g: GameManifest) => string;
  locale: string;
}

/** Lower-case, no spaces or Thai tone/vowel marks that people often type differently. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\s\-_'’.!?]/g, '')
    .replace(/[่-์]/g, '');
}

/** Does the game match the search text in any language (name, description or id)? */
export function matchesText(g: GameManifest, text: string): boolean {
  const q = normalize(text);
  if (!q) return true;
  const hay = [g.id, g.name.th, g.name.en, g.description.th, g.description.en].map(normalize);
  // Names count first; descriptions only for queries of 2+ characters so one letter doesn't match everything.
  return (
    hay.slice(0, 3).some((h) => h.includes(q)) || (q.length >= 2 && hay.slice(3).some((h) => h.includes(q)))
  );
}

/** Filter then sort the library. Ties keep the registry order. */
export function browse(games: readonly GameManifest[], q: BrowseQuery, d: BrowseData): GameManifest[] {
  const fav = new Set(d.favorites);
  const out = games
    .map((g, i) => ({ g, i }))
    .filter(({ g }) => q.category === 'all' || g.category === q.category)
    .filter(({ g }) => q.players === null || fitsPlayerCount(g, q.players))
    .filter(({ g }) => !q.favoritesOnly || fav.has(g.id))
    .filter(({ g }) => matchesText(g, q.text));
  const stat = (g: GameManifest) => d.stats.get(g.id) ?? { count: 0, lastAt: 0 };
  const len = (g: GameManifest) => g.sessionLengthSec[0] + g.sessionLengthSec[1];
  const by: Record<Sort, (a: { g: GameManifest; i: number }, b: { g: GameManifest; i: number }) => number> = {
    picked: (a, b) => a.i - b.i,
    newest: (a, b) => b.i - a.i,
    mostPlayed: (a, b) => stat(b.g).count - stat(a.g).count || a.i - b.i,
    recent: (a, b) => stat(b.g).lastAt - stat(a.g).lastAt || a.i - b.i,
    name: (a, b) => d.name(a.g).localeCompare(d.name(b.g), d.locale) || a.i - b.i,
    shortest: (a, b) => len(a.g) - len(b.g) || a.i - b.i,
  };
  return out.sort(by[q.sort]).map(({ g }) => g);
}
