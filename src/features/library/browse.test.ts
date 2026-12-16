import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@/core/game/contract';
import { browse, matchesText, normalize, type BrowseQuery } from './browse';

const game = (id: string, th: string, en: string, players: [number, number], len: [number, number]) =>
  ({
    id,
    name: { th, en },
    description: { th: `คำอธิบาย ${th}`, en: `About ${en}` },
    category: 'party',
    modes: { passAndPlay: { minPlayers: players[0], maxPlayers: players[1] } },
    orientations: ['portrait'],
    input: { minTouchPoints: 1 },
    engine: 'react',
    assets: { locales: ['th', 'en'] },
    sessionLengthSec: len,
    emoji: '🎲',
  }) as unknown as GameManifest;

const [a, b, c] = [
  game('a', 'หยุดให้เป๊ะ', 'On the Dot', [2, 6], [120, 300]),
  game('b', 'เศรษฐีไทย', 'Thai Tycoon', [2, 4], [900, 1800]),
  game('c', 'จับคู่', 'Match Up', [2, 2], [60, 120]),
] as const;
const games = [a, b, c];
const base: BrowseQuery = { text: '', category: 'all', players: null, favoritesOnly: false, sort: 'picked' };
const data = {
  favorites: ['c'],
  stats: new Map([
    ['b', { count: 5, lastAt: 10 }],
    ['c', { count: 1, lastAt: 99 }],
  ]),
  name: (g: GameManifest) => g.name.en,
  locale: 'en',
};
const ids = (q: Partial<BrowseQuery>) => browse(games, { ...base, ...q }, data).map((g) => g.id);

describe('library browse', () => {
  it('normalizes case, spaces and Thai tone marks', () => {
    expect(normalize('On The  Dot')).toBe('onthedot');
    expect(normalize('เป๊ะ')).toBe(normalize('เปะ'));
  });

  it('searches names in either language and ignores tone marks', () => {
    expect(matchesText(a, 'dot')).toBe(true);
    expect(matchesText(a, 'หยุดใหเปะ')).toBe(true);
    expect(matchesText(b, 'tycoon')).toBe(true);
    expect(ids({ text: 'xyz' })).toEqual([]);
  });

  it('filters by player count and favorites', () => {
    expect(ids({ players: 4 })).toEqual(['a', 'b']);
    expect(ids({ players: 6 })).toEqual(['a']);
    expect(ids({ favoritesOnly: true })).toEqual(['c']);
  });

  it('sorts', () => {
    expect(ids({ sort: 'newest' })).toEqual(['c', 'b', 'a']);
    expect(ids({ sort: 'mostPlayed' })).toEqual(['b', 'c', 'a']);
    expect(ids({ sort: 'recent' })).toEqual(['c', 'b', 'a']);
    expect(ids({ sort: 'name' })).toEqual(['c', 'a', 'b']);
    expect(ids({ sort: 'shortest' })).toEqual(['c', 'a', 'b']);
  });
});
