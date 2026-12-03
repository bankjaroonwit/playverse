import type { GameManifest } from '@/core/game/contract';
import type { RosterPlayer } from '@/core/players';
import { buildSession } from '@/core/session';
import type { ActiveSession } from '@/stores/session';
import type { DailyChallenge } from './daily';

/** Solo session with the day's fixed seed, settings and modifiers. */
export function dailySession(
  challenge: DailyChallenge,
  game: GameManifest,
  player: RosterPlayer,
): ActiveSession | null {
  const built = buildSession({
    game,
    players: [player],
    mode: 'solo',
    settings: challenge.settings,
    modifiers: challenge.modifiers,
    seed: challenge.seed,
  });
  if (!built.ok) return null;
  return {
    gameId: game.id,
    config: built.config,
    profileIds: { [player.id]: player.profileId },
    context: { kind: 'daily', date: challenge.date },
  };
}
