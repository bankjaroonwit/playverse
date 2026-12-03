import { useMemo } from 'react';
import { resolveRoster, type RosterPlayer } from '@/core/players';
import { usePlayers } from '@/stores/players';

/** The current roster resolved against saved profiles. */
export function useRosterPlayers(): RosterPlayer[] {
  const roster = usePlayers((s) => s.roster);
  const profiles = usePlayers((s) => s.profiles);
  return useMemo(() => resolveRoster(roster, profiles), [roster, profiles]);
}
