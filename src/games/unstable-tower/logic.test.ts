import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  PLINTH_TOP,
  VIEW_H,
  WORLD_W,
  cameraY,
  craneSpeed,
  craneX,
  hangY,
  heightScore,
  isFallen,
  pickBlock,
  roundPoints,
  soloResult,
  towerHeight,
  versusResult,
} from './logic';

describe('unstable tower rules', () => {
  it('picks sensible blocks; balls and wedges only when wild', () => {
    const rng = createRng(1);
    const tame = Array.from({ length: 300 }, (_, i) => pickBlock(rng, false, i % 10));
    expect(tame.some((b) => b.kind === 'ball' || b.kind === 'wedge')).toBe(false);
    expect(tame.some((b) => b.kind === 'pillar')).toBe(true);
    const wild = Array.from({ length: 300 }, () => pickBlock(rng, true, 0));
    expect(wild.some((b) => b.kind === 'ball')).toBe(true);
    for (const b of tame) expect(b.hw * 2).toBeLessThan(WORLD_W / 2);
  });

  it('crane sways within the world and speeds up', () => {
    for (let t = 0; t < 20; t += 0.37) {
      const x = craneX(t, craneSpeed(10, true));
      expect(x).toBeGreaterThan(0.5);
      expect(x).toBeLessThan(WORLD_W - 0.5);
    }
    expect(craneSpeed(20, false)).toBeGreaterThan(craneSpeed(0, false));
    expect(craneSpeed(0, true)).toBeGreaterThan(craneSpeed(0, false));
  });

  it('measures the tower and knows what fell', () => {
    expect(towerHeight([])).toBe(0);
    expect(towerHeight([PLINTH_TOP + 0.6, PLINTH_TOP + 2.1])).toBeCloseTo(2.1);
    expect(heightScore(2.345)).toBe(235);
    expect(isFallen(PLINTH_TOP - 2)).toBe(true);
    expect(isFallen(PLINTH_TOP + 0.1)).toBe(false);
  });

  it('keeps the hanging block in view as the tower grows', () => {
    for (const top of [0, 3, 10, 25]) {
      const cam = cameraY(top);
      const y = hangY(top);
      expect(y).toBeGreaterThan(cam);
      expect(y).toBeLessThan(cam + VIEW_H);
    }
  });

  it('scores rounds and results', () => {
    expect(roundPoints(['a', 'b', 'c'], 'b')).toEqual({ a: 1, b: 0, c: 1 });
    expect(versusResult({ a: 2, b: 3 }, 12).rankings[0]!.playerId).toBe('b');
    expect(soloResult('p', 1.5, 7).rankings[0]!.rawScore).toBe(150);
  });
});
