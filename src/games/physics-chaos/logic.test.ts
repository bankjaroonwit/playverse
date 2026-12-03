import { describe, expect, it } from 'vitest';
import {
  ARENA_RADIUS,
  MIN_ARENA_RADIUS,
  SHRINK_DELAY_S,
  SHRINK_DURATION_S,
  arenaRadiusAt,
  botShouldDash,
  buttonZones,
  isOut,
  matchOver,
  roundOutcome,
  soloResult,
  spawnPositions,
  versusResult,
  wrapAngle,
} from './logic';

describe('arena', () => {
  it('shrinks only after the delay and stops at the minimum', () => {
    expect(arenaRadiusAt(SHRINK_DELAY_S, true)).toBe(ARENA_RADIUS);
    expect(arenaRadiusAt(SHRINK_DELAY_S + SHRINK_DURATION_S / 2, true)).toBeCloseTo(
      (ARENA_RADIUS + MIN_ARENA_RADIUS) / 2,
    );
    expect(arenaRadiusAt(999, true)).toBe(MIN_ARENA_RADIUS);
    expect(arenaRadiusAt(999, false)).toBe(ARENA_RADIUS);
  });

  it('knows who has fallen off', () => {
    expect(isOut({ x: 3, y: 4 }, 6)).toBe(false);
    expect(isOut({ x: 6, y: 8 }, 9.9)).toBe(true);
  });

  it('spawns fighters evenly inside the platform', () => {
    const pts = spawnPositions(4);
    expect(pts).toHaveLength(4);
    for (const p of pts) expect(Math.hypot(p.x, p.y)).toBeCloseTo(ARENA_RADIUS * 0.6);
    const d01 = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
    const d12 = Math.hypot(pts[1]!.x - pts[2]!.x, pts[1]!.y - pts[2]!.y);
    expect(d01).toBeCloseTo(d12);
  });
});

describe('bot', () => {
  it('wraps angles', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapAngle(-Math.PI / 2 - 2 * Math.PI)).toBeCloseTo(-Math.PI / 2);
  });

  it('dashes only when aimed at the target', () => {
    expect(botShouldDash({ x: 0, y: 0 }, 0, { x: 5, y: 0 }, 10)).toBe(true);
    expect(botShouldDash({ x: 0, y: 0 }, Math.PI / 2, { x: 5, y: 0 }, 10)).toBe(false);
  });

  it('does not dash off the edge', () => {
    // Near the right edge, target further right (outside): aiming outwards is suicide.
    expect(botShouldDash({ x: 8, y: 0 }, 0, { x: 9.5, y: 0 }, 10)).toBe(false);
    // Same spot, target towards the centre: fine.
    expect(botShouldDash({ x: 8, y: 0 }, Math.PI, { x: 2, y: 0 }, 10)).toBe(true);
  });
});

describe('rounds and results', () => {
  it('ends a round with zero or one fighter left', () => {
    expect(roundOutcome(['a', 'b'])).toEqual({ over: false, winner: null });
    expect(roundOutcome(['b'])).toEqual({ over: true, winner: 'b' });
    expect(roundOutcome([])).toEqual({ over: true, winner: null });
  });

  it('ends the match at the target number of round wins', () => {
    expect(matchOver({ a: 1, b: 1 }, 2)).toBe(false);
    expect(matchOver({ a: 2, b: 1 }, 2)).toBe(true);
  });

  it('ranks by round wins, solo by knockouts', () => {
    const r = versusResult({ a: 1, b: 2 }, { a: 3, b: 1 });
    expect(r.rankings[0]!.playerId).toBe('b');
    expect(r.stats).toEqual({ knockouts: 3 });
    expect(soloResult('p', 7)).toMatchObject({
      scoreUnit: 'count',
      rankings: [{ playerId: 'p', rawScore: 7, placement: 1 }],
    });
  });

  it('places dash buttons on the short edges without overlap', () => {
    for (const n of [2, 3, 4]) {
      const zones = buttonZones(n);
      expect(zones).toHaveLength(n);
      for (const z of zones) expect(z.x === 0 || z.x + z.w === 1).toBe(true);
    }
    expect(buttonZones(1)[0]).toMatchObject({ w: 1, h: 1 });
  });
});
