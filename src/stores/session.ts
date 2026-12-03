import { create } from 'zustand';
import type { GameResult, Mode, SessionPlayer } from '@/core/game/contract';
import type { Dictionary } from '@/core/i18n/types';
import { PLAYER_COLORS } from '@/ui/tokens';

/**
 * Minimal Stage 1 session state: the last result, so the Results page can show it.
 * The full Session System (player assignment, rounds, multi-game parties) is Stage 2.
 */
export interface LastResult {
  gameId: string;
  mode: Mode;
  players: SessionPlayer[];
  result: GameResult;
}

interface SessionState {
  lastResult: LastResult | null;
  setLastResult: (r: LastResult) => void;
}

export const useSession = create<SessionState>()((set) => ({
  lastResult: null,
  setLastResult: (lastResult) => set({ lastResult }),
}));

/** Temporary guest players until Player Setup exists (Stage 2). */
export function guestPlayers(count: number, t: Dictionary): SessionPlayer[] {
  return Array.from({ length: count }, (_, i) => {
    const c = PLAYER_COLORS[i % PLAYER_COLORS.length]!;
    return {
      id: `guest-${i + 1}`,
      name: t.player.defaultName(i + 1),
      color: { hex: c.hex, onHex: c.onHex, shape: c.shape },
    };
  });
}
