import { describe, expect, it, vi } from 'vitest';
import type { Profile } from '@/core/storage';
import type { ProgressData } from '@/features/achievements/achievements';
import { unlockedAchievements } from '@/features/achievements/achievements';
import { levelFor, profileXp } from '@/features/achievements/progression';
import { DEFAULT_PASS_HASH, hashCode } from '@/stores/admin';
import { findProfile, runCommand, xpForLevel, type AdminContext } from './commands';

const profile = (id: string, name: string): Profile => ({
  id,
  name,
  avatarId: 'a',
  colorId: 'c',
  createdAt: 0,
  updatedAt: 0,
});

const empty: ProgressData = { history: [], tournaments: [], daily: [], highScores: [], categories: {} };

function ctx(over: Partial<AdminContext> = {}): AdminContext {
  return {
    authed: true,
    profiles: [profile('p1', 'Boss'), profile('p2', 'Bam'), profile('p3', 'Mint')],
    games: [{ id: 'on-the-dot', name: 'On the Dot', emoji: '⏱️' }],
    loadProgress: async () => empty,
    navigate: vi.fn(),
    login: () => false,
    logout: vi.fn(),
    setPasscode: vi.fn(),
    addXp: vi.fn(),
    grantAchievements: vi.fn(),
    clearGrants: vi.fn(),
    close: vi.fn(),
    clear: vi.fn(),
    ...over,
  };
}

describe('admin console', () => {
  it('keeps admin commands behind login', async () => {
    const c = ctx({ authed: false });
    const out = await runCommand('xp Boss 100', c);
    expect(out[0]!.kind).toBe('err');
    expect(c.addXp).not.toHaveBeenCalled();
  });

  it('checks the default passcode by hash', () => {
    expect(hashCode('pv-admin')).toBe(DEFAULT_PASS_HASH);
    expect(hashCode('nope')).not.toBe(DEFAULT_PASS_HASH);
  });

  it('finds profiles by exact name, then unique prefix', () => {
    const list = ctx().profiles;
    expect(findProfile('boss', list)).toEqual({ profile: list[0] });
    expect(findProfile('mi', list)).toEqual({ profile: list[2] });
    expect(findProfile('b', list)).toHaveProperty('error');
  });

  it('gives XP to one or all profiles, with or without a slash', async () => {
    const c = ctx();
    await runCommand('/xp boss 250', c);
    expect(c.addXp).toHaveBeenCalledWith('p1', 250);
    await runCommand('xp all -10', c);
    expect(c.addXp).toHaveBeenCalledTimes(4);
  });

  it('sets a level by topping up bonus XP', async () => {
    const c = ctx();
    await runCommand('level Mint 5', c);
    expect(c.addXp).toHaveBeenCalledWith('p3', xpForLevel(5));
    expect(levelFor(xpForLevel(5)).level).toBe(5);
  });

  it('unlocks a known achievement only', async () => {
    const c = ctx();
    expect((await runCommand('unlock Boss nope', c))[0]!.kind).toBe('err');
    await runCommand('unlock Boss first-game', c);
    expect(c.grantAchievements).toHaveBeenCalledWith('p1', ['first-game']);
  });

  it('navigates to games and pages', async () => {
    const c = ctx();
    await runCommand('play on-the', c);
    expect(c.navigate).toHaveBeenCalledWith('/games/on-the-dot');
    await runCommand('go library', c);
    expect(c.navigate).toHaveBeenCalledWith('/library');
  });

  it('grants feed into XP and achievements', () => {
    const data: ProgressData = { ...empty, admin: { xp: { p1: 300 }, achievements: { p1: ['first-game'] } } };
    expect(profileXp('p1', data)).toBe(300);
    expect(unlockedAchievements('p1', data)).toContain('first-game');
    expect(profileXp('p1', { ...empty, admin: { xp: { p1: -50 }, achievements: {} } })).toBe(0);
  });
});
