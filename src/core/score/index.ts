import type { GameResult } from '@/core/game/contract';

/**
 * Score System (docs/GAME_CONTRACT.md §5). Pure functions, safe for games to import.
 */
export type Rankings = GameResult['rankings'];

/**
 * Rank raw scores with standard competition ranking: ties share a placement and the
 * next placement skips (1, 1, 3). Non-finite scores rank last.
 */
export function rankScores(
  scores: { playerId: string; rawScore: number }[],
  lowerIsBetter = false,
): Rankings {
  const value = (s: number) => (Number.isFinite(s) ? (lowerIsBetter ? s : -s) : Number.POSITIVE_INFINITY);
  const sorted = [...scores].sort((a, b) => value(a.rawScore) - value(b.rawScore));
  const out: Rankings = [];
  sorted.forEach((s, i) => {
    const prev = out[i - 1];
    const tied = prev && value(sorted[i - 1]!.rawScore) === value(s.rawScore);
    out.push({ playerId: s.playerId, rawScore: s.rawScore, placement: tied ? prev.placement : i + 1 });
  });
  return out;
}

/** Convenience: build a full GameResult from a score map. */
export function resultFromScores(
  scores: Record<string, number>,
  options: {
    scoreUnit?: GameResult['scoreUnit'];
    lowerIsBetter?: boolean;
    stats?: Record<string, number>;
  } = {},
): GameResult {
  const rankings = rankScores(
    Object.entries(scores).map(([playerId, rawScore]) => ({ playerId, rawScore })),
    options.lowerIsBetter,
  );
  return {
    rankings,
    scoreUnit: options.scoreUnit ?? 'points',
    lowerIsBetter: options.lowerIsBetter,
    stats: options.stats,
  };
}

/**
 * Placement points for tournaments and combined scores: with N players 1st gets N,
 * last gets 1. Tied players share the average of the places they occupy.
 */
export function placementPoints(rankings: Rankings): Record<string, number> {
  const n = rankings.length;
  const groups = new Map<number, string[]>();
  for (const r of rankings) groups.set(r.placement, [...(groups.get(r.placement) ?? []), r.playerId]);
  const points: Record<string, number> = {};
  for (const [placement, ids] of groups) {
    let sum = 0;
    for (let k = 0; k < ids.length; k++) sum += n - (placement + k) + 1;
    for (const id of ids) points[id] = sum / ids.length;
  }
  return points;
}

export interface Standing {
  playerId: string;
  points: number;
  wins: number;
  placement: number;
}

/** Combine several results into overall standings (sorted, ties by points share placement). */
export function combineStandings(results: { rankings: Rankings }[]): Standing[] {
  const totals = new Map<string, { points: number; wins: number }>();
  for (const r of results) {
    const pts = placementPoints(r.rankings);
    for (const rank of r.rankings) {
      const t = totals.get(rank.playerId) ?? { points: 0, wins: 0 };
      t.points += pts[rank.playerId] ?? 0;
      if (rank.placement === 1) t.wins += 1;
      totals.set(rank.playerId, t);
    }
  }
  const ranked = rankScores([...totals].map(([playerId, t]) => ({ playerId, rawScore: t.points })));
  return ranked.map((r) => ({
    playerId: r.playerId,
    points: r.rawScore,
    wins: totals.get(r.playerId)!.wins,
    placement: r.placement,
  }));
}

/** Display a raw score with its unit (units are language-neutral). */
export function formatScore(value: number, unit: GameResult['scoreUnit']): string {
  switch (unit) {
    case 'ms':
      return `${Math.round(value)} ms`;
    case 'level':
      return `Lv ${value}`;
    default:
      return String(value);
  }
}
