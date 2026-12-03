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

/** All matches (for profile stats). */
export function useAllHistory(): HistoryEntry[] | null {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  useEffect(() => {
    let alive = true;
    historyRepo
      .all()
      .then((e) => alive && setEntries(e))
      .catch(() => alive && setEntries([]));
    return () => {
      alive = false;
    };
  }, []);
  return entries;
}
