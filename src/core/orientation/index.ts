import { useSyncExternalStore } from 'react';
import type { Orientation } from '@/core/game/contract';

/**
 * Basic orientation detection (docs/LOCAL_MULTIPLAYER.md §6). Stage 2 extends this
 * into the full Orientation Manager (per-game layouts, safe-area helpers).
 */
const QUERY = '(orientation: portrait)';

export function getOrientation(): Orientation {
  if (typeof window === 'undefined') return 'portrait';
  return window.matchMedia(QUERY).matches ? 'portrait' : 'landscape';
}

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

export function useOrientation(): Orientation {
  return useSyncExternalStore(subscribe, getOrientation, () => 'portrait');
}
