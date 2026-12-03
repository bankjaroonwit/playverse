import type { GameManifest, GameModule } from './contract';

export const LOAD_TIMEOUT_MS = 20_000;

const cache = new Map<string, Promise<GameModule>>();

/**
 * Loads a game's implementation chunk once and caches it. Failures are not cached,
 * so a retry triggers a fresh download.
 */
export function loadGameModule(manifest: GameManifest, timeoutMs = LOAD_TIMEOUT_MS): Promise<GameModule> {
  const cached = cache.get(manifest.id);
  if (cached) return cached;

  const promise = new Promise<GameModule>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Loading "${manifest.id}" timed out`)), timeoutMs);
    manifest
      .load()
      .then((mod) => {
        if (!mod || typeof mod.mount !== 'function') {
          throw new Error(`Game "${manifest.id}" does not export a valid GameModule`);
        }
        resolve(mod);
      })
      .catch(reject)
      .finally(() => clearTimeout(timer));
  });

  cache.set(manifest.id, promise);
  promise.catch(() => cache.delete(manifest.id));
  return promise;
}

/** Test helper. */
export function clearLoaderCache() {
  cache.clear();
}
