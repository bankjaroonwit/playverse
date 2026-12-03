import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Reaction Rush rules (pure, unit-tested). See README.md.
 * Lower is better: each round costs the reaction time in ms; a false start or a miss
 * costs a fixed penalty, so the final score is the average cost per round.
 */
export const FALSE_START_MS = 1000;
export const MISS_MS = 1500;
/** How long the GO signal stays tappable (normal / "flash" modifier). */
export const WINDOW_MS = 1500;
export const FLASH_WINDOW_MS = 700;

export type Outcome = { kind: 'hit'; ms: number } | { kind: 'false' } | { kind: 'miss' };

export interface RoundPlan {
  /** Delay before the GO signal. */
  waitMs: number;
  /** Fake signals before GO (tapping one is a false start). */
  decoys: { atMs: number; durationMs: number }[];
  /** Tap window after GO. */
  windowMs: number;
}

export interface PlanOptions {
  decoy: boolean;
  flash: boolean;
}

export function planRound(rng: SeededRng, opts: PlanOptions): RoundPlan {
  const waitMs = Math.round(rng.range(1400, 4000));
  const decoys: RoundPlan['decoys'] = [];
  if (opts.decoy && rng.chance(0.7)) {
    // One or two fakes, never overlapping and always ending well before GO.
    const count = rng.int(1, 2);
    let earliest = 500;
    for (let i = 0; i < count; i++) {
      const latest = waitMs - 700;
      if (earliest > latest) break;
      const atMs = Math.round(rng.range(earliest, latest));
      decoys.push({ atMs, durationMs: 450 });
      earliest = atMs + 900;
    }
  }
  return { waitMs, decoys, windowMs: opts.flash ? FLASH_WINDOW_MS : WINDOW_MS };
}

/** Classify a tap. `signalAt` is null while the GO signal has not appeared yet. */
export function classifyTap(tapAt: number, signalAt: number | null, windowMs: number): Outcome {
  if (signalAt === null || tapAt < signalAt) return { kind: 'false' };
  const ms = Math.round(tapAt - signalAt);
  return ms > windowMs ? { kind: 'miss' } : { kind: 'hit', ms };
}

export function outcomeCost(o: Outcome): number {
  if (o.kind === 'hit') return o.ms;
  return o.kind === 'false' ? FALSE_START_MS : MISS_MS;
}

export interface Summary {
  averageMs: number;
  bestMs: number | null;
  hits: number;
  falseStarts: number;
  misses: number;
}

export function summarize(outcomes: readonly Outcome[]): Summary {
  const hits = outcomes.filter((o): o is Extract<Outcome, { kind: 'hit' }> => o.kind === 'hit');
  const total = outcomes.reduce((sum, o) => sum + outcomeCost(o), 0);
  return {
    averageMs: outcomes.length ? Math.round(total / outcomes.length) : MISS_MS,
    bestMs: hits.length ? Math.min(...hits.map((h) => h.ms)) : null,
    hits: hits.length,
    falseStarts: outcomes.filter((o) => o.kind === 'false').length,
    misses: outcomes.filter((o) => o.kind === 'miss').length,
  };
}

/** Fastest valid tap(s) of a round; empty if nobody hit. */
export function roundWinners(round: Readonly<Record<string, Outcome>>): string[] {
  let best = Infinity;
  let ids: string[] = [];
  for (const [id, o] of Object.entries(round)) {
    if (o.kind !== 'hit') continue;
    if (o.ms < best) {
      best = o.ms;
      ids = [id];
    } else if (o.ms === best) ids.push(id);
  }
  return ids;
}

export function buildResult(byPlayer: Readonly<Record<string, readonly Outcome[]>>): GameResult {
  const summaries = Object.entries(byPlayer).map(([id, list]) => [id, summarize(list)] as const);
  const result = resultFromScores(Object.fromEntries(summaries.map(([id, s]) => [id, s.averageMs])), {
    scoreUnit: 'ms',
    lowerIsBetter: true,
  });
  const bests = summaries.map(([, s]) => s.bestMs).filter((b): b is number => b !== null);
  return {
    ...result,
    stats: {
      bestMs: bests.length ? Math.min(...bests) : 0,
      falseStarts: summaries.reduce((n, [, s]) => n + s.falseStarts, 0),
    },
  };
}
