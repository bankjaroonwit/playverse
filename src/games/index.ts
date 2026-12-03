import type { GameManifest } from '@/core/game/contract';
import { devManifests } from './_dev/manifests';
import { bluffIt } from './bluff-it/manifest';
import { drawGuess } from './draw-guess/manifest';
import { hotPotato } from './hot-potato/manifest';
import { memoryFlip } from './memory-flip/manifest';
import { oneWrongChoice } from './one-wrong-choice/manifest';
import { physicsChaos } from './physics-chaos/manifest';
import { quizMayhem } from './quiz-mayhem/manifest';
import { reactionRush } from './reaction-rush/manifest';

/**
 * Registry source: every game's manifest. Implementations are lazy-loaded via manifest.load().
 * Real games are added here from Stage 3 onwards.
 */
export const manifests: GameManifest[] = [
  reactionRush,
  quizMayhem,
  physicsChaos,
  drawGuess,
  // Stage 4, batch 1 (party)
  hotPotato,
  bluffIt,
  memoryFlip,
  oneWrongChoice,
  ...devManifests,
];
