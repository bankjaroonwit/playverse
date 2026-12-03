import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  GROUND,
  JUMP_V,
  PLAYER_X,
  controlFor,
  makeObstacle,
  obstacleGap,
  overlaps,
  playerBox,
  rollObstacle,
  runScore,
  runSpeed,
  stepJump,
  viewScale,
  warningSeconds,
} from './logic';

describe('obstacle panic rules', () => {
  const at = (kind: Parameters<typeof makeObstacle>[0]) => makeObstacle(kind, PLAYER_X);

  it('low obstacles hit a runner on the ground but not one in the air', () => {
    expect(overlaps(playerBox(GROUND, false), at('crate'))).toBe(true);
    expect(overlaps(playerBox(GROUND - 0.2, false), at('crate'))).toBe(false);
    expect(overlaps(playerBox(GROUND - 0.2, false), at('spikes'))).toBe(false);
  });

  it('high obstacles hit a standing runner but not a ducking one', () => {
    expect(overlaps(playerBox(GROUND, false), at('bar'))).toBe(true);
    expect(overlaps(playerBox(GROUND, true), at('bar'))).toBe(false);
    expect(overlaps(playerBox(GROUND, false), at('bird'))).toBe(true);
    expect(overlaps(playerBox(GROUND, true), at('bird'))).toBe(false);
  });

  it('a jump clears a crate at its peak and lands again', () => {
    let s = { y: GROUND, vy: -JUMP_V, grounded: false };
    let peak = GROUND;
    for (let i = 0; i < 120 && !(s.grounded && i > 0); i++) {
      s = stepJump(s.y, s.vy, 1 / 60);
      peak = Math.min(peak, s.y);
    }
    expect(GROUND - peak).toBeGreaterThan(0.25);
    expect(s.grounded).toBe(true);
  });

  it('unlocks nastier obstacles over time and speeds up', () => {
    const rng = createRng(3);
    const early = new Set(Array.from({ length: 200 }, () => rollObstacle(rng, 1000)));
    expect(early.has('spikes') || early.has('bird')).toBe(false);
    const late = new Set(Array.from({ length: 200 }, () => rollObstacle(rng, 30_000)));
    expect(late.has('bird')).toBe(true);
    expect(runSpeed(0, false)).toBeCloseTo(0.85);
    expect(runSpeed(999_999, false)).toBe(2.1);
    expect(runSpeed(0, true)).toBeGreaterThan(1.1);
    expect(obstacleGap(rng, 999_999)).toBeGreaterThanOrEqual(0.62 * 0.85);
  });

  it('swaps controls during a swap event and scores distance plus coins', () => {
    expect(controlFor('left', false)).toBe('jump');
    expect(controlFor('right', false)).toBe('duck');
    expect(controlFor('left', true)).toBe('duck');
    expect(runScore(12.34, 3)).toBe(123 + 30);
  });

  it('shows enough track ahead in portrait as well as landscape', () => {
    // Portrait phone: about 1.5 s of warning at the start (was ~0.2 s before the fix).
    expect(warningSeconds(375, 700, runSpeed(0, false))).toBeGreaterThan(1.4);
    expect(warningSeconds(812, 375, runSpeed(0, false))).toBeGreaterThan(2);
    // Ground stays on screen, about 66% down.
    const v = viewScale(375, 700);
    expect(GROUND * v.U + v.offY).toBeCloseTo(700 * 0.66);
    expect(viewScale(812, 375)).toEqual({ U: 375, offY: 0 });
  });
});
