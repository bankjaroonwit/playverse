import { describe, expect, it } from 'vitest';
import type { GameManifest, SessionPlayer } from '@/core/game/contract';
import { availableModes, buildSession, defaultMode, resolveSettings } from '.';

const game = {
  id: 'g',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  settings: [
    {
      id: 'rounds',
      label: { th: '', en: '' },
      options: [
        { value: '1', label: { th: '', en: '' } },
        { value: '3', label: { th: '', en: '' } },
      ],
      default: '1',
    },
  ],
  modifiers: [{ id: 'gravity', name: { th: '', en: '' }, description: { th: '', en: '' } }],
} as unknown as GameManifest;

const players = (n: number): SessionPlayer[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    avatarId: 'blob',
    color: { hex: '#000', onHex: '#fff', shape: 'circle' },
  }));

describe('session', () => {
  it('lists modes that fit the player count', () => {
    expect(availableModes(game, 1)).toEqual(['solo']);
    expect(availableModes(game, 3)).toEqual(['passAndPlay', 'sameScreen']);
    expect(availableModes(game, 6)).toEqual(['passAndPlay']);
  });

  it('prefers same-screen, then pass & play', () => {
    expect(defaultMode(game, 1)).toBe('solo');
    expect(defaultMode(game, 4)).toBe('sameScreen');
    expect(defaultMode(game, 5)).toBe('passAndPlay');
    expect(defaultMode(game, 9)).toBeNull();
  });

  it('fills defaults and rejects unknown setting values', () => {
    expect(resolveSettings(game, { rounds: '3' })).toEqual({ rounds: '3' });
    expect(resolveSettings(game, { rounds: '99', junk: 'x' })).toEqual({ rounds: '1' });
  });

  it('builds a config only for supported combinations', () => {
    const ok = buildSession({
      game,
      players: players(2),
      mode: 'sameScreen',
      modifiers: ['gravity', 'bogus'],
      seed: 5,
    });
    expect(ok.ok && ok.config.modifiers).toEqual(['gravity']);
    expect(ok.ok && ok.config.seed).toBe(5);
    expect(buildSession({ game, players: players(6), mode: 'sameScreen' })).toEqual({
      ok: false,
      reason: 'players',
    });
    expect(buildSession({ game, players: players(2), mode: 'hybrid' })).toEqual({
      ok: false,
      reason: 'mode',
    });
    expect(buildSession({ game, players: players(1), mode: 'solo', orientation: 'landscape' })).toEqual({
      ok: false,
      reason: 'orientation',
    });
  });
});
