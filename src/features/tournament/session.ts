import type { GameManifest } from '@/core/game/contract';
import { colorById, type RosterPlayer } from '@/core/players';
import type { TournamentPlayer, TournamentRecord } from '@/core/storage';
import { quickSession } from '@/features/quickplay/quickStart';
import type { ActiveSession, GameChoices } from '@/stores/session';

/** Tournament players as roster players, so the normal session builder can use them. */
export function asRoster(players: readonly TournamentPlayer[]): RosterPlayer[] {
  return players.map((p) => ({
    key: p.id,
    kind: p.profileId ? 'profile' : 'guest',
    id: p.id,
    profileId: p.profileId,
    name: p.name,
    avatarId: p.avatarId,
    colorId: p.colorId,
    color: colorById(p.colorId),
  }));
}

export function toTournamentPlayers(roster: readonly RosterPlayer[]): TournamentPlayer[] {
  return roster.map((p) => ({
    id: p.id,
    profileId: p.profileId,
    name: p.name,
    avatarId: p.avatarId,
    colorId: p.colorId,
    colorHex: p.color.hex,
  }));
}

/** Session for one tournament game, using the group's usual choices for that game. */
export function matchSession(
  t: TournamentRecord,
  index: number,
  game: GameManifest,
  choices?: GameChoices,
): ActiveSession | null {
  const session = quickSession(game, asRoster(t.players), choices);
  return session && { ...session, context: { kind: 'tournament', tournamentId: t.id, match: index } };
}
