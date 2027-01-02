import type { GameManifest } from '@/core/game/contract';
import { devManifests } from './_dev/manifests';
import { aimPanic } from './aim-panic/manifest';
import { baccarat } from './baccarat/manifest';
import { bluffIt } from './bluff-it/manifest';
import { clickageddon } from './clickageddon/manifest';
import { dodgeMaster } from './dodge-master/manifest';
import { drawGuess } from './draw-guess/manifest';
import { fallingFloor } from './falling-floor/manifest';
import { foreheadGuess } from './forehead-guess/manifest';
import { hotPotato } from './hot-potato/manifest';
import { logicTrap } from './logic-trap/manifest';
import { memoryFlip } from './memory-flip/manifest';
import { numberMayhem } from './number-mayhem/manifest';
import { obstaclePanic } from './obstacle-panic/manifest';
import { ohanaCards } from './ohana-cards/manifest';
import { songSnap } from './song-snap/manifest';
import { lyricGuess } from './lyric-guess/manifest';
import { oneWrongChoice } from './one-wrong-choice/manifest';
import { perfectStack } from './perfect-stack/manifest';
import { pokDeng } from './pok-deng/manifest';
import { physicsChaos } from './physics-chaos/manifest';
import { quizMayhem } from './quiz-mayhem/manifest';
import { rageQuit } from './rage-quit/manifest';
import { randomDisaster } from './random-disaster/manifest';
import { reactionRush } from './reaction-rush/manifest';
import { revolverRoulette } from './revolver-roulette/manifest';
import { unstableTower } from './unstable-tower/manifest';
import { wordCrack } from './word-crack/manifest';
import { flagPlanet } from './flag-planet/manifest';
import { fourColors } from './four-colors/manifest';
import { xO } from './x-o/manifest';
import { makhos } from './makhos/manifest';
import { cctvCount } from './cctv-count/manifest';
import { weighIt } from './weigh-it/manifest';
import { fairSlice } from './fair-slice/manifest';
import { chess } from './chess/manifest';
import { poker } from './poker/manifest';
import { hideSeek } from './hide-seek/manifest';
import { trueOrFake } from './true-or-fake/manifest';
import { flashNumber } from './flash-number/manifest';
import { mixRight } from './mix-right/manifest';
import { ballClash } from './ball-clash/manifest';
import { wordScramble } from './word-scramble/manifest';
import { wordSearch } from './word-search/manifest';
import { minesweeper } from './minesweeper/manifest';
import { airHockey } from './air-hockey/manifest';
import { miniGolf } from './mini-golf/manifest';
import { eightBall } from './eight-ball/manifest';
import { snakesLadders } from './snakes-ladders/manifest';
import { thaiTycoon } from './thai-tycoon/manifest';
import { onTheDot } from './on-the-dot/manifest';
import { missingPiece } from './missing-piece/manifest';
import { mysteryAuction } from './mystery-auction/manifest';
import { fastCashier } from './fast-cashier/manifest';
import { chickenCross } from './chicken-cross/manifest';
import { blackjack } from './blackjack/manifest';
import { snakeTurf } from './snake-turf/manifest';
import { whodunit } from './whodunit/manifest';
import { pipeRush } from './pipe-rush/manifest';
import { parkingJam } from './parking-jam/manifest';
import { safeCracker } from './safe-cracker/manifest';
import { laserMirror } from './laser-mirror/manifest';
import { reverseTalk } from './reverse-talk/manifest';
import { mosquitoNet } from './mosquito-net/manifest';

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
  // Stage 4, batch 2 (reflex)
  aimPanic,
  dodgeMaster,
  perfectStack,
  obstaclePanic,
  // Stage 4, batch 3 (puzzle)
  numberMayhem,
  wordScramble,
  logicTrap,
  clickageddon,
  // Stage 4, batch 4 (physics & chaos)
  fallingFloor,
  randomDisaster,
  unstableTower,
  rageQuit,
  // Post-Stage 4: requested by the product owner
  ohanaCards,
  songSnap,
  lyricGuess,
  pokDeng,
  baccarat,
  wordSearch,
  foreheadGuess,
  revolverRoulette,
  wordCrack,
  flagPlanet,
  fourColors,
  xO,
  makhos,
  cctvCount,
  weighIt,
  fairSlice,
  chess,
  poker,
  hideSeek,
  trueOrFake,
  flashNumber,
  mixRight,
  ballClash,
  minesweeper,
  airHockey,
  miniGolf,
  eightBall,
  snakesLadders,
  thaiTycoon,
  onTheDot,
  missingPiece,
  mysteryAuction,
  fastCashier,
  chickenCross,
  blackjack,
  snakeTurf,
  whodunit,
  pipeRush,
  parkingJam,
  safeCracker,
  laserMirror,
  reverseTalk,
  mosquitoNet,
  // Test fixtures: only in dev builds (or VITE_DEV_GAMES=1), so production doesn't ship them.
  ...(import.meta.env.DEV || import.meta.env.VITE_DEV_GAMES === '1' ? devManifests : []),
];
