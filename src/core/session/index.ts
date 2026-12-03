import type { GameManifest, Mode, Orientation, SessionPlayer } from '@/core/game/contract';
import type { SessionConfig } from '@/core/game/controller';
import { supports, type SupportResult } from '@/core/game/registry';
import { MODES } from '@/core/game/contract';
import { randomSeed } from '@/core/services';

/**
 * Session System: turns a roster + choices into a validated SessionConfig.
 */

/** Modes this game allows for a given number of players. */
export function availableModes(game: GameManifest, playerCount: number): Mode[] {
  return MODES.filter((m) => supports(game, { mode: m, players: playerCount }).ok);
}

/** Preferred default: solo for one player, otherwise same-screen → pass & play → hybrid. */
export function defaultMode(game: GameManifest, playerCount: number): Mode | null {
  const order: Mode[] = playerCount === 1 ? ['solo'] : ['sameScreen', 'passAndPlay', 'hybrid'];
  return order.find((m) => supports(game, { mode: m, players: playerCount }).ok) ?? null;
}

/** Fill missing settings with defaults and drop unknown or invalid values. */
export function resolveSettings(
  game: GameManifest,
  chosen: Record<string, string> = {},
): Record<string, string> {
  return Object.fromEntries(
    (game.settings ?? []).map((s) => {
      const v = chosen[s.id];
      return [s.id, v !== undefined && s.options.some((o) => o.value === v) ? v : s.default];
    }),
  );
}

export type BuildResult = { ok: true; config: SessionConfig } | (SupportResult & { ok: false });

export function buildSession(input: {
  game: GameManifest;
  players: SessionPlayer[];
  mode: Mode;
  settings?: Record<string, string>;
  modifiers?: string[];
  orientation?: Orientation;
  seed?: number;
}): BuildResult {
  const check = supports(input.game, {
    mode: input.mode,
    players: input.players.length,
    orientation: input.orientation,
  });
  if (!check.ok) return check;
  const allowedModifiers = new Set((input.game.modifiers ?? []).map((m) => m.id));
  return {
    ok: true,
    config: {
      mode: input.mode,
      players: input.players.map((p) => ({ id: p.id, name: p.name, avatarId: p.avatarId, color: p.color })),
      settings: resolveSettings(input.game, input.settings),
      modifiers: (input.modifiers ?? []).filter((m) => allowedModifiers.has(m)),
      seed: input.seed ?? randomSeed(),
    },
  };
}

/** Player count range across all modes, used to tell users how many players a game needs. */
export function fitsPlayerCount(game: GameManifest, playerCount: number): boolean {
  return availableModes(game, playerCount).length > 0;
}
