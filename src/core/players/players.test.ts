import { describe, expect, it } from 'vitest';
import type { Profile } from '@/core/storage/schema';
import { cleanName, moveEntry, pickColor, resolveRoster, type RosterEntry } from '.';

const profile: Profile = { id: 'x', name: 'Ann', avatarId: 'cat', colorId: 'p3', createdAt: 1, updatedAt: 1 };

describe('player helpers', () => {
  it('picks the preferred colour when free, otherwise the first free one', () => {
    expect(pickColor([], 'p5')).toBe('p5');
    expect(pickColor(['p5'], 'p5')).toBe('p1');
    expect(pickColor(['p1', 'p2'])).toBe('p3');
  });

  it('cleans names', () => {
    expect(cleanName('   Big    Bob   ')).toBe('Big Bob');
    expect(cleanName('x'.repeat(40))).toHaveLength(16);
  });

  it('moves entries within bounds', () => {
    const list = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
    expect(moveEntry(list, 'b', -1).map((e) => e.key)).toEqual(['b', 'a', 'c']);
    expect(moveEntry(list, 'a', -1).map((e) => e.key)).toEqual(['a', 'b', 'c']);
  });

  it('resolves profiles and guests, dropping deleted profiles', () => {
    const roster: RosterEntry[] = [
      { key: 'k1', kind: 'profile', profileId: 'x', colorId: 'p2' },
      { key: 'k2', kind: 'guest', name: 'Guest', avatarId: 'owl', colorId: 'p4' },
      { key: 'k3', kind: 'profile', profileId: 'deleted', colorId: 'p5' },
    ];
    const r = resolveRoster(roster, [profile]);
    expect(r.map((p) => [p.id, p.name, p.avatarId, p.colorId])).toEqual([
      ['profile:x', 'Ann', 'cat', 'p2'],
      ['guest:k2', 'Guest', 'owl', 'p4'],
    ]);
    expect(r[0]!.profileId).toBe('x');
    expect(r[1]!.profileId).toBeNull();
  });
});
