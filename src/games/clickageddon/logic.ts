import type { SeededRng } from '@/core/services';

/**
 * Clickageddon rules (pure, unit-tested). See README.md and D-030.
 * Tap the big button for coins, spend them on upgrades, survive chaos events.
 * Your SCORE is every coin you ever earned — spending never lowers it, so upgrades
 * are an investment and timing them is the strategy.
 */
export type Upgrade = 'finger' | 'robot' | 'boost';
export const UPGRADES: readonly Upgrade[] = ['finger', 'robot', 'boost'];
export const MAX_BOOST = 3;

export interface Levels {
  finger: number;
  robot: number;
  boost: number;
}

export const START: Levels = { finger: 0, robot: 0, boost: 0 };

/** Price of the next level. */
export function cost(u: Upgrade, level: number): number {
  switch (u) {
    case 'finger':
      return Math.round(12 * Math.pow(1.55, level));
    case 'robot':
      return Math.round(25 * Math.pow(1.65, level));
    case 'boost':
      return Math.round(150 * Math.pow(2.4, level));
  }
}

export function canBuy(u: Upgrade, levels: Levels, wallet: number): boolean {
  if (u === 'boost' && levels.boost >= MAX_BOOST) return false;
  return wallet >= cost(u, levels[u]);
}

export function multiplier(levels: Levels, fever: boolean): number {
  return Math.pow(1.5, levels.boost) * (fever ? 3 : 1);
}

export function perTap(levels: Levels, fever: boolean): number {
  return (1 + levels.finger) * multiplier(levels, fever);
}

export function perSecond(levels: Levels, fever: boolean): number {
  return 1.5 * levels.robot * multiplier(levels, fever);
}

export type Chaos = 'runaway' | 'rain' | 'taxman' | 'fever';
export const CHAOS: readonly Chaos[] = ['runaway', 'rain', 'taxman', 'fever'];
export const CHAOS_MS = 4500;
export const TAXMAN_TAPS = 5;

export function chaosGap(rng: SeededRng, double: boolean): number {
  return rng.range(6000, 9000) * (double ? 0.55 : 1);
}

/** The taxman takes a share of your wallet (not your score) if you don't chase him off. */
export function tax(wallet: number, greedy: boolean): number {
  return Math.floor(wallet * (greedy ? 0.5 : 0.25));
}

/** A falling coin is worth a few taps. */
export function rainCoin(levels: Levels): number {
  return Math.round(perTap(levels, false) * 5);
}
