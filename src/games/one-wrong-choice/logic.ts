import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * One Wrong Choice rules (pure, unit-tested). See README.md.
 * Press-your-luck: every step shows a row of doors and one hides a trap. Each safe pick
 * grows your pot; bank it any time — or keep going and risk losing it all.
 */
export type Item = 'torch' | 'shield' | 'coins';

export interface StepOptions {
  cursed: boolean;
  items: boolean;
}

export interface Step {
  index: number;
  doors: number;
  traps: number[];
  item: { door: number; kind: Item } | null;
}

export const MAX_STEPS = 10;
export const COINS_BONUS = 25;
export const ITEM_CHANCE = 0.35;

/** Cursed runs get 4 doors with 2 traps from step 4. */
export function makeStep(rng: SeededRng, index: number, opts: StepOptions): Step {
  const hard = opts.cursed && index >= 4;
  const doors = hard ? 4 : 3;
  const order = rng.shuffle(Array.from({ length: doors }, (_, i) => i));
  const traps = order.slice(0, hard ? 2 : 1).sort((a, b) => a - b);
  const safe = order.slice(traps.length);
  const item =
    opts.items && rng.chance(ITEM_CHANCE)
      ? { door: rng.pick(safe), kind: rng.pick<Item>(['torch', 'shield', 'coins']) }
      : null;
  return { index, doors, traps, item };
}

/** Points a safe pick adds at step `index` (1-based). Greedy runs pay 1.5×. */
export function stepValue(index: number, greedy: boolean): number {
  return Math.round(10 * index * (greedy ? 1.5 : 1));
}

/** Greedy runs may only bank on every third step. */
export function canBank(stepsCleared: number, greedy: boolean): boolean {
  if (stepsCleared <= 0) return false;
  return !greedy || stepsCleared % 3 === 0 || stepsCleared >= MAX_STEPS;
}

export interface RunState {
  pot: number;
  cleared: number;
  shield: boolean;
  torch: boolean;
}

export type PickOutcome =
  | { kind: 'safe'; state: RunState; gained: number; item: Item | null }
  | { kind: 'shielded'; state: RunState }
  | { kind: 'bust'; lost: number };

/** Resolve a door pick. */
export function resolvePick(step: Step, door: number, state: RunState, greedy: boolean): PickOutcome {
  if (step.traps.includes(door)) {
    if (state.shield)
      return {
        kind: 'shielded',
        state: { ...state, shield: false, torch: false, cleared: state.cleared + 1 },
      };
    return { kind: 'bust', lost: state.pot };
  }
  const item = step.item?.door === door ? step.item.kind : null;
  const gained = stepValue(step.index, greedy) + (item === 'coins' ? COINS_BONUS : 0);
  return {
    kind: 'safe',
    gained,
    item,
    state: {
      pot: state.pot + gained,
      cleared: state.cleared + 1,
      shield: state.shield || item === 'shield',
      torch: item === 'torch',
    },
  };
}

/** With a torch, one safe door is shown before picking (the lowest-numbered one). */
export function torchDoor(step: Step): number {
  for (let i = 0; i < step.doors; i++) if (!step.traps.includes(i)) return i;
  return 0;
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  stats: { bestRun: number; busts: number },
): GameResult {
  return { ...resultFromScores(totals, { scoreUnit: 'points' }), stats };
}
