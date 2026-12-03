import type { GameManifest } from '@/core/game/contract';
import { devManifests } from './_dev/manifests';

/**
 * Registry source: every game's manifest. Implementations are lazy-loaded via manifest.load().
 * Real games are added here from Stage 3 onwards.
 */
export const manifests: GameManifest[] = [...devManifests];
