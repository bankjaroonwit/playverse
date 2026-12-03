import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GameResult, Mode, SessionPlayer } from '@/core/game/contract';
import type { SessionConfig } from '@/core/game/controller';
import { newId } from '@/core/players';
import { randomSeed } from '@/core/services';
import { highScoresRepo, historyRepo, type HistoryPlayer } from '@/core/storage';
import { PLAYER_COLORS } from '@/ui/tokens';

/**
 * Session System state: the configuration about to be played, the last result,
 * and each game's last-used choices (so rematches and Quick Play skip setup).
 */
export interface ActiveSession {
  gameId: string;
  config: SessionConfig;
  /** session player id → saved profile id (null for guests), for history/high scores. */
  profileIds: Record<string, string | null>;
}

export interface LastResult {
  gameId: string;
  mode: Mode;
  players: SessionPlayer[];
  result: GameResult;
  /** 0-based best high-score rank reached in this game, or -1. */
  highScoreRank: number;
}

export interface GameChoices {
  mode: Mode;
  settings: Record<string, string>;
  modifiers: string[];
}

interface SessionState {
  active: ActiveSession | null;
  lastResult: LastResult | null;
  choices: Record<string, GameChoices>;
  start(session: ActiveSession): void;
  /** Same players, mode and settings with a fresh random seed. Returns false if nothing to replay. */
  rematch(): boolean;
  /** Persist the result to history and high scores, then expose it to the Results page. */
  recordResult(session: ActiveSession, result: GameResult): Promise<void>;
}

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      active: null,
      lastResult: null,
      choices: {},

      start(session) {
        const { mode, settings, modifiers } = session.config;
        set({
          active: session,
          choices: { ...get().choices, [session.gameId]: { mode, settings, modifiers } },
        });
      },

      rematch() {
        const active = get().active;
        if (!active) return false;
        set({ active: { ...active, config: { ...active.config, seed: randomSeed() } } });
        return true;
      },

      async recordResult(session, result) {
        const { config, gameId, profileIds } = session;
        const players: HistoryPlayer[] = config.players.map((p) => ({
          id: p.id,
          profileId: profileIds[p.id] ?? null,
          name: p.name,
          colorId: colorIdOf(p),
          avatarId: p.avatarId,
        }));
        let highScoreRank = -1;
        try {
          await historyRepo.add({
            id: newId(),
            gameId,
            mode: config.mode,
            playedAt: Date.now(),
            players,
            result,
          });
          highScoreRank = await highScoresRepo.record(gameId, result, players, config.mode);
        } catch (error) {
          // Never lose the result screen because storage failed (private mode, quota…).
          console.error('[PLAYVERSE] could not save result', error);
        }
        set({ lastResult: { gameId, mode: config.mode, players: config.players, result, highScoreRank } });
      },
    }),
    {
      name: 'playverse.session',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ choices: s.choices }),
    },
  ),
);

function colorIdOf(p: SessionPlayer): string {
  return PLAYER_COLORS.find((c) => c.hex === p.color.hex)?.id ?? 'p1';
}
