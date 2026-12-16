import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GameResult, Mode, SessionPlayer } from '@/core/game/contract';
import type { SessionConfig } from '@/core/game/controller';
import { newId } from '@/core/players';
import { randomSeed } from '@/core/services';
import { dailyRepo, highScoresRepo, historyRepo, tournamentsRepo, type HistoryPlayer } from '@/core/storage';
import { unlockedAchievements } from '@/features/achievements/achievements';
import { loadProgress } from '@/features/achievements/progress';
import { profileXp } from '@/features/achievements/progression';
import { recordMatch } from '@/features/tournament/tournament';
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
  /** Where this game was started from, when it counts for more than itself. */
  context?: SessionContext;
  /** Incremented by rematch(): the game remounts even when the seed stays the same. */
  retry?: number;
}

export type SessionContext =
  { kind: 'tournament'; tournamentId: string; match: number } | { kind: 'daily'; date: string };

/** XP a saved profile had before and after this game. */
export interface XpGain {
  /** Session player id. */
  playerId: string;
  profileId: string;
  name: string;
  before: number;
  after: number;
}

export interface UnlockedNow {
  profileId: string;
  name: string;
  achievementIds: string[];
}

export interface LastResult {
  gameId: string;
  mode: Mode;
  players: SessionPlayer[];
  result: GameResult;
  /** 0-based best high-score rank reached in this game, or -1. */
  highScoreRank: number;
  modifiers: string[];
  context?: SessionContext;
  /** Daily Challenge: whether someone beat their best for the day. */
  dailyImproved?: boolean;
  /** Achievements unlocked by this game, per saved profile. */
  unlocked: UnlockedNow[];
  /** XP earned by each saved profile (missing in results saved by older versions). */
  xp?: XpGain[];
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
        // The Daily Challenge picks its own settings: don't overwrite the player's usual ones.
        if (session.context?.kind === 'daily') return set({ active: session });
        set({
          active: session,
          choices: { ...get().choices, [session.gameId]: { mode, settings, modifiers } },
        });
      },

      rematch() {
        const active = get().active;
        if (!active || active.context?.kind === 'tournament') return false;
        // A daily retry keeps the day's seed; bump a counter so the game still remounts.
        const seed = active.context?.kind === 'daily' ? active.config.seed : randomSeed();
        set({ active: { ...active, config: { ...active.config, seed }, retry: (active.retry ?? 0) + 1 } });
        return true;
      },

      async recordResult(session, result) {
        const { config, gameId, profileIds, context } = session;
        const players: HistoryPlayer[] = config.players.map((p) => ({
          id: p.id,
          profileId: profileIds[p.id] ?? null,
          name: p.name,
          colorId: colorIdOf(p),
          avatarId: p.avatarId,
        }));
        const profiles = players.filter((p) => p.profileId) as (HistoryPlayer & { profileId: string })[];
        let highScoreRank = -1;
        let dailyImproved: boolean | undefined;
        let unlocked: UnlockedNow[] = [];
        let xp: XpGain[] = [];
        try {
          const before = profiles.length ? await loadProgress() : null;
          const now = Date.now();
          await historyRepo.add({ id: newId(), gameId, mode: config.mode, playedAt: now, players, result });
          highScoreRank = await highScoresRepo.record(gameId, result, players, config.mode);
          if (context?.kind === 'daily') {
            dailyImproved = false;
            for (const r of result.rankings) {
              const p = players.find((x) => x.id === r.playerId);
              if (!p) continue;
              const entry = { profileId: p.profileId, name: p.name, score: r.rawScore, at: now };
              if (await dailyRepo.record(context.date, gameId, result, entry)) dailyImproved = true;
            }
          }
          if (context?.kind === 'tournament') {
            const t = await tournamentsRepo.get(context.tournamentId);
            if (t && t.matches[context.match]?.rankings === null)
              await tournamentsRepo.put(recordMatch(t, context.match, result.rankings, now));
          }
          if (before) {
            const after = await loadProgress();
            unlocked = profiles
              .map((p) => {
                const had = new Set(unlockedAchievements(p.profileId, before));
                const ids = unlockedAchievements(p.profileId, after).filter((id) => !had.has(id));
                return { profileId: p.profileId, name: p.name, achievementIds: ids };
              })
              .filter((u) => u.achievementIds.length > 0);
            xp = profiles.map((p) => ({
              playerId: p.id,
              profileId: p.profileId,
              name: p.name,
              before: profileXp(p.profileId, before),
              after: profileXp(p.profileId, after),
            }));
          }
        } catch (error) {
          // Never lose the result screen because storage failed (private mode, quota…).
          console.error('[PLAYVERSE] could not save result', error);
        }
        set({
          lastResult: {
            gameId,
            mode: config.mode,
            players: config.players,
            result,
            highScoreRank,
            modifiers: config.modifiers,
            context,
            dailyImproved,
            unlocked,
            xp,
          },
        });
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
