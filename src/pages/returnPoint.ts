import { useCallback } from 'react';
import { useNavigate } from 'react-router';

/**
 * Leaving a game should not leave Player Setup / Game Configuration behind in the
 * browser history: otherwise Back after a game lands on the configuration page instead
 * of the library or home. The Game Details page marks its history position; leaving a
 * game walks back to that very entry (so the next Back goes where it came from).
 */
const KEY = 'playverse.returnPoint';

interface Mark {
  gameId: string;
  idx: number;
}

const currentIdx = (): number | null => {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof idx === 'number' ? idx : null;
};

/** Called by Game Details when it is shown. */
export function markReturnPoint(gameId: string) {
  const idx = currentIdx();
  if (idx === null) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ gameId, idx } satisfies Mark));
  } catch {
    // Storage blocked: leaving a game just falls back to a fresh Game Details entry.
  }
}

/** How many steps back the game's details entry is, or null when it is not behind us. */
export function stepsBackTo(gameId: string): number | null {
  const now = currentIdx();
  let mark: Mark | null = null;
  try {
    mark = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Mark | null;
  } catch {
    return null;
  }
  if (now === null || !mark || mark.gameId !== gameId || typeof mark.idx !== 'number') return null;
  return mark.idx < now ? now - mark.idx : null;
}

/**
 * Leave a game: back to its details page, or — with `then` — replace that entry with
 * `then` (results), so the setup and configuration pages drop out of history.
 */
export function useLeaveGame(gameId: string) {
  const navigate = useNavigate();
  return useCallback(
    (then?: string) => {
      const steps = stepsBackTo(gameId);
      if (steps === null) {
        void navigate(then ?? `/games/${gameId}`, { replace: true });
        return;
      }
      if (then) {
        const onPop = () => {
          window.removeEventListener('popstate', onPop);
          setTimeout(() => void navigate(then, { replace: true }), 0);
        };
        window.addEventListener('popstate', onPop);
      }
      void navigate(-steps);
    },
    [navigate, gameId],
  );
}
