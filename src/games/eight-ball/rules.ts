import type { SeededRng } from '@/core/services';
import { BALL_R, TABLE, Table, isSolid, isStripe, type TableEvent } from './sim';

/**
 * Eight-ball rules (pure, unit-tested).
 *  - The table is open after the break; the first ball you pocket legally picks your group
 *    (solids 1–7 or stripes 9–15).
 *  - Pocket one of yours legally and you shoot again.
 *  - Fouls hand the other player the cue ball anywhere: scratching (the cue ball drops),
 *    hitting nothing, or hitting the wrong ball first (theirs, or the 8 too early).
 *  - Clear your group, then pocket the 8 to win. The 8 early, or with a scratch, loses.
 *  - The 8 on the break comes back to the foot spot.
 */
export type Group = 'solids' | 'stripes';

export interface Match {
  /** Each side's group, once decided. */
  groups: [Group | null, Group | null];
  turn: 0 | 1;
  /** The next shot is the break. */
  breakShot: boolean;
  /** The player to shoot has the cue ball in hand. */
  inHand: boolean;
  winner: 0 | 1 | null;
  shots: number;
}

export const newMatch = (first: 0 | 1 = 0): Match => ({
  groups: [null, null],
  turn: first,
  breakShot: true,
  inHand: false,
  winner: null,
  shots: 0,
});

export const inGroup = (id: number, g: Group | null) =>
  g === 'solids' ? isSolid(id) : g === 'stripes' ? isStripe(id) : false;

/** Balls of this side's group still on the table. */
export function left(table: Table, g: Group | null) {
  return table.balls.filter((b) => !b.potted && inGroup(b.id, g)).length;
}

/** Which balls a side may hit first. */
export function targets(m: Match, table: Table, side: 0 | 1): number[] {
  const g = m.groups[side];
  const on = table.balls.filter((b) => !b.potted && b.id !== 0);
  if (!g) return on.filter((b) => b.id !== 8).map((b) => b.id);
  const mine = on.filter((b) => inGroup(b.id, g)).map((b) => b.id);
  return mine.length ? mine : [8];
}

export type Foul = 'scratch' | 'miss' | 'wrong';

export interface Outcome {
  foul: Foul | null;
  /** Balls that dropped (not the cue ball). */
  potted: number[];
  /** A group was just decided: who got what. */
  assigned: Group | null;
  /** The shooter goes again. */
  again: boolean;
  /** The 8 went down on the break and was put back. */
  respotted: boolean;
  /** Set when the game is over. */
  winner: 0 | 1 | null;
  /** Why it ended. */
  end: 'eight' | 'early-eight' | 'scratch-eight' | null;
}

/** Judge a finished shot from its events, and update the match. The table is fixed up too. */
export function judge(
  m: Match,
  table: Table,
  events: readonly TableEvent[],
  groupsLeftBefore: number,
): Outcome {
  const side = m.turn;
  const other: 0 | 1 = side === 0 ? 1 : 0;
  const first = events.find((e) => e.kind === 'hit' && (e.a === 0 || e.b === 0)) as
    Extract<TableEvent, { kind: 'hit' }> | undefined;
  const firstId = first ? (first.a === 0 ? first.b : first.a) : null;
  const potted = events.filter((e) => e.kind === 'pot').map((e) => (e as { id: number }).id);
  const scratch = potted.includes(0);
  const balls = potted.filter((id) => id !== 0);
  const g = m.groups[side];
  const wasBreak = m.breakShot;
  m.breakShot = false;
  m.shots++;

  let foul: Foul | null = null;
  if (scratch) foul = 'scratch';
  else if (firstId === null) foul = 'miss';
  else if (!wasBreak) {
    const legal = g ? (groupsLeftBefore > 0 ? inGroup(firstId, g) : firstId === 8) : firstId !== 8;
    if (!legal) foul = 'wrong';
  }

  const out: Outcome = {
    foul,
    potted: balls,
    assigned: null,
    again: false,
    respotted: false,
    winner: null,
    end: null,
  };

  // The eight ball.
  if (balls.includes(8)) {
    if (wasBreak) {
      table.respot(8);
      out.respotted = true;
    } else {
      const cleared = g !== null && groupsLeftBefore === 0;
      out.winner = cleared && !foul ? side : other;
      out.end = cleared ? (foul ? 'scratch-eight' : 'eight') : 'early-eight';
      m.winner = out.winner;
      return out;
    }
  }

  if (scratch) table.placeCue(TABLE.W / 2, TABLE.H * 0.78);

  // Open table: the first legal pot (not on the break) picks the groups.
  const pots = balls.filter((id) => id !== 8);
  if (!g && !foul && !wasBreak && pots.length) {
    const mine: Group = isSolid(pots[0]!) ? 'solids' : 'stripes';
    m.groups[side] = mine;
    m.groups[other] = mine === 'solids' ? 'stripes' : 'solids';
    out.assigned = mine;
  }
  const g2 = m.groups[side];
  if (!foul) out.again = wasBreak ? pots.length > 0 : pots.some((id) => (g2 ? inGroup(id, g2) : true));
  if (!out.again) m.turn = other;
  m.inHand = foul !== null;
  // A very long game is decided on balls left (it never happens in normal play).
  if (m.shots >= 160) {
    const l0 = left(table, m.groups[0]);
    const l1 = left(table, m.groups[1]);
    out.winner = l0 <= l1 ? 0 : 1;
    m.winner = out.winner;
  }
  return out;
}

// ---------------------------------------------------------------- the computer

export type Level = 'easy' | 'normal' | 'hard';
const NOISE: Record<Level, number> = { easy: 0.05, normal: 0.018, hard: 0.006 };
const TRIES: Record<Level, number> = { easy: 2, normal: 6, hard: 12 };

export interface Plan {
  angle: number;
  power: number;
  /** Where to put the cue ball first, when it is in hand. */
  place?: { x: number; y: number };
}

/** Clear straight path for a ball from (x1,y1) to (x2,y2)? */
function clear(table: Table, x1: number, y1: number, x2: number, y2: number, skip: number[]) {
  const ex = x2 - x1;
  const ey = y2 - y1;
  const l2 = ex * ex + ey * ey || 1;
  return table.balls.every((b) => {
    if (b.potted || skip.includes(b.id)) return true;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * ex + (b.y - y1) * ey) / l2));
    return Math.hypot(b.x - (x1 + ex * t), b.y - (y1 + ey * t)) > BALL_R * 2 - 0.2;
  });
}

interface Candidate {
  angle: number;
  power: number;
  score: number;
}

/** Straight-in and cut shots at every legal ball into every pocket, best first. */
function candidates(m: Match, table: Table, side: 0 | 1): Candidate[] {
  const cue = table.cue;
  const out: Candidate[] = [];
  for (const id of targets(m, table, side)) {
    const b = table.ball(id);
    for (const p of table.pockets) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const dp = Math.hypot(dx, dy) || 1;
      const gx = b.x - (dx / dp) * BALL_R * 2;
      const gy = b.y - (dy / dp) * BALL_R * 2;
      const cx = gx - cue.x;
      const cy = gy - cue.y;
      const dc = Math.hypot(cx, cy) || 1;
      const cut = (cx * dx + cy * dy) / (dc * dp);
      if (cut < 0.3) continue;
      if (!clear(table, cue.x, cue.y, gx, gy, [0, id])) continue;
      if (!clear(table, b.x, b.y, p.x, p.y, [0, id])) continue;
      const power = Math.min(1, 0.25 + (dc + dp * 1.4) / (TABLE.H * 1.1));
      out.push({ angle: Math.atan2(cy, cx), power, score: cut * cut * (60 / (dc + dp + 20)) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/** How good a shot turned out, tried out on a copy of the table. */
function tryShot(m: Match, table: Table, side: 0 | 1, angle: number, power: number) {
  const t = table.clone();
  const mm: Match = { ...m, groups: [...m.groups] as Match['groups'] };
  const before = left(t, mm.groups[side]);
  t.shoot(angle, power, m.breakShot);
  t.settle(20);
  const o = judge(mm, t, t.drain(), before);
  if (o.winner !== null) return o.winner === side ? 100 : -100;
  if (o.foul) return -10;
  return o.again ? 10 + o.potted.length : 0;
}

/** The computer's shot: pick the best looking pots, try a few out, add a human wobble. */
export function plan(m: Match, table: Table, side: 0 | 1, level: Level, rng: SeededRng): Plan {
  let place: Plan['place'];
  if (m.inHand) {
    // Try a handful of spots and keep the one with the best shot.
    let best = -Infinity;
    for (let i = 0; i < 14; i++) {
      const x = rng.range(10, TABLE.W - 10);
      const y = m.breakShot ? rng.range(TABLE.H * 0.76, TABLE.H * 0.9) : rng.range(12, TABLE.H - 12);
      if (!table.canPlace(x, y, m.breakShot)) continue;
      const t = table.clone();
      t.placeCue(x, y);
      const c = candidates(m, t, side)[0];
      const s = c ? c.score : -1;
      if (s > best) {
        best = s;
        place = { x, y };
      }
    }
    if (place) table.placeCue(place.x, place.y, m.breakShot);
  }
  if (m.breakShot) {
    const head = table.ball(targets(m, table, side)[0] ?? 1);
    const a = Math.atan2(head.y - table.cue.y, head.x - table.cue.x) + rng.range(-0.02, 0.02);
    return { angle: a, power: 1, place };
  }
  const list = candidates(m, table, side).slice(0, TRIES[level]);
  let pick: Candidate | undefined;
  let bestScore = -Infinity;
  for (const c of list) {
    const s = tryShot(m, table, side, c.angle, c.power) + c.score;
    if (s > bestScore) {
      bestScore = s;
      pick = c;
    }
  }
  if (!pick) {
    // Nothing to pot: at least hit one of ours, at a gentle pace.
    const ids = targets(m, table, side);
    const cue = table.cue;
    const reach = ids
      .map((id) => table.ball(id))
      .filter((b) => clear(table, cue.x, cue.y, b.x, b.y, [0, b.id]))
      .sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y))[0];
    const b = reach ?? table.ball(ids[0] ?? 8);
    pick = { angle: Math.atan2(b.y - cue.y, b.x - cue.x), power: 0.45, score: 0 };
  }
  return { angle: pick.angle + rng.range(-1, 1) * NOISE[level], power: pick.power, place };
}
