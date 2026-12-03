import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { GameContext, Orientation } from '@/core/game/contract';

const subscribeResize = (cb: () => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};

/** Current orientation, re-rendering when the device rotates. */
export function useGameOrientation(ctx: GameContext): Orientation {
  return useSyncExternalStore(subscribeResize, () => ctx.orientation);
}

/** Latest value in a ref, for event handlers that must not go stale. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
