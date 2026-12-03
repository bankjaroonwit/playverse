import type { GameResult } from '@/core/game/contract';
import { resultFromScores } from '@/core/score';

/**
 * Turn plan for "everyone has a go" skill games (Stage 4 reflex batch): each player
 * plays `attempts` solo runs in seat order, round by round; their best run counts.
 */
export function attemptOrder(players: number, attempts: number): { player: number; attempt: number }[] {
  const out: { player: number; attempt: number }[] = [];
  for (let a = 0; a < attempts; a++) for (let p = 0; p < players; p++) out.push({ player: p, attempt: a });
  return out;
}

/** New best for a player, and how much it improved (for ctx.reportScore). */
export function improveBest(
  best: Readonly<Record<string, number>>,
  playerId: string,
  score: number,
): { best: Record<string, number>; delta: number; record: boolean } {
  const old = best[playerId] ?? 0;
  if (score <= old) return { best: { ...best }, delta: 0, record: false };
  return { best: { ...best, [playerId]: score }, delta: score - old, record: true };
}

export function bestResult(
  best: Readonly<Record<string, number>>,
  unit: GameResult['scoreUnit'],
  stats?: Record<string, number>,
): GameResult {
  return { ...resultFromScores({ ...best }, { scoreUnit: unit }), ...(stats ? { stats } : {}) };
}
