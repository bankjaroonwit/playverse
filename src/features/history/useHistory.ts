import { useEffect, useState } from 'react';
import { historyRepo, type HistoryEntry } from '@/core/storage';

/** Recent matches, newest first. Returns null while loading. */
export function useRecentHistory(limit = 5): HistoryEntry[] | null {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  useEffect(() => {
    let alive = true;
    historyRepo
      .recent(limit)
      .then((e) => alive && setEntries(e))
      .catch(() => alive && setEntries([]));
    return () => {
      alive = false;
    };
  }, [limit]);
  return entries;
}

/** How often and how recently each game was played. */
export interface GamePlayStats {
  count: number;
  lastAt: number;
}

/** Play counts per game id from the whole history; empty while loading. */
export function useGamePlayStats(): ReadonlyMap<string, GamePlayStats> {
  const [stats, setStats] = useState<ReadonlyMap<string, GamePlayStats>>(() => new Map());
  useEffect(() => {
    let alive = true;
    historyRepo
      .all()
      .then((all) => {
        const map = new Map<string, GamePlayStats>();
        for (const h of all) {
          const s = map.get(h.gameId) ?? { count: 0, lastAt: 0 };
          map.set(h.gameId, { count: s.count + 1, lastAt: Math.max(s.lastAt, h.playedAt) });
        }
        if (alive) setStats(map);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return stats;
}
