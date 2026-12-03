/**
 * Keeps the screen awake during play where supported (docs/LOCAL_MULTIPLAYER.md §7).
 * Silently does nothing on unsupported browsers.
 */
export function createWakeLock() {
  let sentinel: WakeLockSentinel | null = null;
  let wanted = false;

  async function acquire() {
    wanted = true;
    if (sentinel || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      const s = await navigator.wakeLock.request('screen');
      if (!wanted) {
        void s.release();
        return;
      }
      sentinel = s;
      s.addEventListener('release', () => {
        if (sentinel === s) sentinel = null;
      });
    } catch {
      // Denied (e.g. low battery or page hidden) — not critical.
    }
  }

  function release() {
    wanted = false;
    const s = sentinel;
    sentinel = null;
    if (s) void s.release().catch(() => {});
  }

  return { acquire, release };
}
