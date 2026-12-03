import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import { PLAYER_Y, fallSpeed, runScore, spawn, spawnGap, steer, touches, type Faller } from './logic';

describe('dodge master rules', () => {
  it('ramps up and caps', () => {
    expect(fallSpeed(0)).toBeCloseTo(0.38);
    expect(fallSpeed(10 * 60_000)).toBe(1.15);
    expect(spawnGap(0)).toBe(620);
    expect(spawnGap(10 * 60_000)).toBe(170);
  });

  it('spawns walls only after 15 s, giant rocks are bigger', () => {
    const rng = createRng(6);
    const early = Array.from({ length: 300 }, () => spawn(rng, 5_000, false));
    expect(early.some((f) => f.kind === 'wall')).toBe(false);
    const late = Array.from({ length: 300 }, () => spawn(rng, 30_000, true));
    expect(late.some((f) => f.kind === 'wall')).toBe(true);
    expect(Math.max(...late.filter((f) => f.kind === 'rock').map((f) => f.r))).toBeGreaterThan(0.07);
  });

  it('detects hits and lets you through a wall gap', () => {
    const w = 400;
    const h = 800;
    const rock: Faller = { kind: 'rock', x: 0.5, y: PLAYER_Y, r: 0.05, speed: 1 };
    expect(touches(rock, 200, w, h)).toBe(true);
    expect(touches(rock, 20, w, h)).toBe(false);
    const wall: Faller = {
      kind: 'wall',
      x: 0.5,
      y: PLAYER_Y,
      r: 0.03,
      speed: 1,
      gap: { x: 0.3, half: 0.13 },
    };
    expect(touches(wall, 0.3 * w, w, h)).toBe(false);
    expect(touches(wall, 0.8 * w, w, h)).toBe(true);
  });

  it('scores time and stars; steering is speed-capped', () => {
    expect(runScore(12_345, 3)).toBe(123 + 150);
    expect(steer(0.5, 0.9, 0.05)).toBeCloseTo(0.62);
    expect(steer(0.5, 0.52, 0.05)).toBe(0.52);
  });
});
