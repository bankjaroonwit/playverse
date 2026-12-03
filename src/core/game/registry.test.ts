import { describe, expect, it } from 'vitest';
import type { GameManifest } from './contract';
import { GameRegistry, playerRange, supports, validateManifest } from './registry';
import { manifests } from '@/games';

const valid: GameManifest = {
  id: 'test-game',
  emoji: '🎮',
  name: { th: 'ทดสอบ', en: 'Test' },
  description: { th: 'คำอธิบาย', en: 'Description' },
  category: 'skill',
  modes: { solo: { minPlayers: 1, maxPlayers: 1 }, passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  sessionLengthSec: [30, 90],
  load: async () => ({ mount: () => ({ start() {}, pause() {}, resume() {}, reset() {}, dispose() {} }) }),
};

describe('validateManifest', () => {
  it('accepts a valid manifest', () => {
    expect(validateManifest(valid)).toEqual([]);
  });

  it.each([
    ['bad id', { id: 'Bad_ID' }],
    ['missing english name', { name: { th: 'ทดสอบ', en: '' } }],
    ['no modes', { modes: {} }],
    ['solo with 2 players', { modes: { solo: { minPlayers: 1, maxPlayers: 2 } } }],
    ['multiplayer with 1 player', { modes: { passAndPlay: { minPlayers: 1, maxPlayers: 4 } } }],
    ['more than 8 players', { modes: { passAndPlay: { minPlayers: 2, maxPlayers: 9 } } }],
    ['same-screen above cap', { modes: { sameScreen: { minPlayers: 2, maxPlayers: 6 } } }],
    ['min > max', { modes: { hybrid: { minPlayers: 5, maxPlayers: 3 } } }],
    ['no orientation', { orientations: [] }],
    ['bad session length', { sessionLengthSec: [60, 10] as [number, number] }],
  ])('rejects %s', (_label, patch) => {
    expect(validateManifest({ ...valid, ...patch } as GameManifest).length).toBeGreaterThan(0);
  });

  it('rejects a setting whose default is not an option', () => {
    const m = {
      ...valid,
      settings: [{ id: 's', label: valid.name, options: [{ value: 'a', label: valid.name }], default: 'b' }],
    };
    expect(validateManifest(m)).toHaveLength(1);
  });

  it('requires setting and modifier text in both languages', () => {
    const half = { th: 'ไทย', en: '' };
    const m = {
      ...valid,
      settings: [{ id: 's', label: half, options: [{ value: 'a', label: half }], default: 'a' }],
      modifiers: [{ id: 'x', name: valid.name, description: half }],
    };
    expect(validateManifest(m)).toHaveLength(3);
  });
});

describe('supports', () => {
  it('checks mode, player count and orientation', () => {
    expect(supports(valid, { mode: 'solo', players: 1 })).toEqual({ ok: true });
    expect(supports(valid, { mode: 'sameScreen', players: 2 })).toEqual({ ok: false, reason: 'mode' });
    expect(supports(valid, { mode: 'passAndPlay', players: 9 })).toEqual({ ok: false, reason: 'players' });
    expect(supports(valid, { mode: 'solo', players: 1, orientation: 'landscape' })).toEqual({
      ok: false,
      reason: 'orientation',
    });
  });

  it('computes the overall player range', () => {
    expect(playerRange(valid)).toEqual([1, 8]);
  });
});

describe('GameRegistry', () => {
  it('throws on duplicate ids', () => {
    expect(() => new GameRegistry([valid, valid], { includeDev: true })).toThrow(/duplicate/);
  });

  it('hides dev fixtures unless requested', () => {
    const dev = { ...valid, id: 'dev-game', dev: true };
    expect(new GameRegistry([valid, dev], { includeDev: false }).list().map((m) => m.id)).toEqual([
      'test-game',
    ]);
    expect(new GameRegistry([valid, dev], { includeDev: true }).size).toBe(2);
  });

  it('accepts every shipped manifest', () => {
    expect(() => new GameRegistry(manifests, { includeDev: true })).not.toThrow();
  });
});
