import type { GameResult } from '@/core/game/contract';
import type { SeededRng } from '@/core/services';
import { resultFromScores } from '@/core/score';

/**
 * Hot Potato rules (pure, unit-tested). See README.md.
 * A bomb with a hidden fuse goes round the table; whoever holds it must finish a tiny
 * task before they may pass it on. Whoever holds it when it explodes scores nothing
 * that round; everyone else scores a point.
 */
export type Fuse = 'short' | 'normal' | 'long';

export const FUSE_RANGE_MS: Record<Fuse, [number, number]> = {
  short: [10_000, 20_000],
  normal: [16_000, 34_000],
  long: [26_000, 50_000],
};

export function rollFuse(rng: SeededRng, fuse: Fuse): number {
  const [min, max] = FUSE_RANGE_MS[fuse];
  return Math.round(rng.range(min, max));
}

/** Seconds between ticks: slow at first, frantic near the end (players can't see the fuse). */
export function tickInterval(elapsedMs: number, fuseMs: number): number {
  const k = Math.min(1, Math.max(0, elapsedMs / fuseMs));
  return Math.round(900 - 720 * k * k);
}

export type Task =
  | { kind: 'tap'; count: number }
  | { kind: 'hold'; ms: number }
  | { kind: 'match'; target: string; options: string[] }
  | { kind: 'math'; text: string; answer: number; options: number[] }
  | { kind: 'order'; count: number; positions: { x: number; y: number }[] };

export const TASK_EMOJI = ['🍎', '🐸', '⭐', '🚗', '🎈', '🐱', '🍩', '⚽', '🌵', '🦄', '🍉', '🎸'];

export function makeTask(rng: SeededRng, hard: boolean, avoid?: Task['kind']): Task {
  const kinds: Task['kind'][] = ['tap', 'hold', 'match', 'math', 'order'];
  const kind = rng.pick(kinds.filter((k) => k !== avoid));
  switch (kind) {
    case 'tap':
      return { kind, count: hard ? rng.int(10, 14) : rng.int(5, 8) };
    case 'hold':
      return { kind, ms: hard ? 2000 : 1200 };
    case 'match': {
      const options = rng.shuffle(TASK_EMOJI).slice(0, hard ? 6 : 4);
      return { kind, target: rng.pick(options), options };
    }
    case 'math': {
      const a = hard ? rng.int(3, 9) : rng.int(2, 12);
      const b = hard ? rng.int(3, 9) : rng.int(2, 12);
      const answer = hard ? a * b : a + b;
      const wrong = new Set<number>();
      while (wrong.size < 2) {
        const w = answer + rng.pick([-3, -2, -1, 1, 2, 3, 10, -10]);
        if (w > 0 && w !== answer) wrong.add(w);
      }
      return {
        kind,
        text: `${a} ${hard ? '×' : '+'} ${b}`,
        answer,
        options: rng.shuffle([answer, ...wrong]),
      };
    }
    case 'order': {
      const count = hard ? 5 : 3;
      return { kind, count, positions: scatter(rng, count) };
    }
  }
}

/** Non-overlapping positions (fractions 0.12–0.88) for the numbered buttons. */
export function scatter(rng: SeededRng, count: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let tries = 0; pts.length < count && tries < 400; tries++) {
    const p = { x: rng.range(0.12, 0.88), y: rng.range(0.15, 0.85) };
    if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 0.26)) pts.push(p);
  }
  while (pts.length < count) pts.push({ x: 0.15 + pts.length * 0.15, y: 0.5 });
  return pts;
}

/** Index of the next holder; `dir` is +1 or -1 (reverse modifier). */
export function nextHolder(index: number, dir: 1 | -1, players: number): number {
  return (((index + dir) % players) + players) % players;
}

/** Points after an explosion: everyone but the holder scores one. */
export function roundPoints(playerIds: readonly string[], exploded: string): Record<string, number> {
  return Object.fromEntries(playerIds.map((id) => [id, id === exploded ? 0 : 1]));
}

export function buildResult(
  totals: Readonly<Record<string, number>>,
  passes: Readonly<Record<string, number>>,
): GameResult {
  return {
    ...resultFromScores(totals, { scoreUnit: 'points' }),
    stats: { passes: Math.max(0, ...Object.values(passes)) },
  };
}
