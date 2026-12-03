import type { GameManifest, Orientation } from '@/core/game/contract';
import type { RosterPlayer } from '@/core/players';
import { buildSession, defaultMode } from '@/core/session';
import type { ActiveSession, GameChoices } from '@/stores/session';

/**
 * Quick Play: a random game that fits the roster size and current orientation,
 * started with the last-used (or default) mode and settings.
 */
export function pickQuickGame(
  games: readonly GameManifest[],
  playerCount: number,
  orientation: Orientation,
  random: () => number = Math.random,
): GameManifest | null {
  const pool = games.filter(
    (g) => g.orientations.includes(orientation) && defaultMode(g, playerCount) !== null,
  );
  return pool.length ? pool[Math.floor(random() * pool.length)]! : null;
}

export function quickSession(
  game: GameManifest,
  players: RosterPlayer[],
  choices?: GameChoices,
): ActiveSession | null {
  const mode =
    choices && buildSession({ game, players, mode: choices.mode }).ok
      ? choices.mode
      : defaultMode(game, players.length);
  if (!mode) return null;
  const built = buildSession({
    game,
    players,
    mode,
    settings: choices?.settings,
    modifiers: choices?.modifiers,
  });
  if (!built.ok) return null;
  return {
    gameId: game.id,
    config: built.config,
    profileIds: Object.fromEntries(players.map((p) => [p.id, p.profileId])),
  };
}
