/**
 * Vibration feedback. Not available on iPhone Safari, so it must only ever add to
 * feedback that is already visible (docs/LOCAL_MULTIPLAYER.md §7).
 */
export type HapticPattern = 'light' | 'medium' | 'heavy' | 'success' | 'error';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  medium: 25,
  heavy: 50,
  success: [15, 40, 15],
  error: [60, 30, 60],
};

export interface HapticsService {
  readonly supported: boolean;
  vibrate(pattern: HapticPattern): void;
}

export function hapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function createHapticsService(isEnabled: () => boolean): HapticsService {
  const supported = hapticsSupported();
  return {
    supported,
    vibrate(pattern) {
      if (!supported || !isEnabled()) return;
      try {
        navigator.vibrate(PATTERNS[pattern]);
      } catch {
        /* ignored */
      }
    },
  };
}
