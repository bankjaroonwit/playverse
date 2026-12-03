import { GameRegistry } from '@/core/game/registry';
import { manifests } from '@/games';

/** Dev fixtures are visible in dev builds, or in any build with VITE_DEV_GAMES=1. */
export const registry = new GameRegistry(manifests, {
  includeDev: import.meta.env.DEV || import.meta.env.VITE_DEV_GAMES === '1',
});
