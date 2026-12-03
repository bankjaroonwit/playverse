import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  accuracyPoints,
  comboMultiplier,
  hitPoints,
  lifetimeMs,
  makeTarget,
  rollKind,
  spawnGap,
} from './logic';

describe('aim panic rules', () => {
  it('speeds up over time but has floors', () => {
    expect(lifetimeMs(0)).toBe(1300);
    expect(lifetimeMs(18_000)).toBe(800);
    expect(lifetimeMs(999_999)).toBe(600);
    expect(spawnGap(0)).toBe(700);
    expect(spawnGap(999_999)).toBe(300);
  });

  it('rolls every kind, more bombs with decoys', () => {
    const rng = createRng(1);
    const count = (decoys: boolean) => {
      const c: Record<string, number> = {};
      for (let i = 0; i < 2000; i++) {
        const k = rollKind(rng, decoys);
        c[k] = (c[k] ?? 0) + 1;
      }
      return c;
    };
    const plain = count(false);
    const nasty = count(true);
    expect(Object.keys(plain).sort()).toEqual(['bomb', 'clock', 'golden', 'normal']);
    expect(nasty.bomb!).toBeGreaterThan(plain.bomb! * 1.5);
  });

  it('keeps targets inside the arena; tiny and golden are smaller', () => {
    const rng = createRng(2);
    for (let i = 0; i < 200; i++) {
      const t = makeTarget(rng, i * 100, { decoys: false, tiny: i % 2 === 0, moving: true });
      expect(t.x).toBeGreaterThanOrEqual(0.12);
      expect(t.x).toBeLessThanOrEqual(0.88);
      expect(t.r).toBeLessThanOrEqual(0.068);
      if (t.kind === 'golden') expect(t.r).toBeLessThan(0.05);
    }
  });

  it('scores accuracy, golden, combo and bombs', () => {
    expect(accuracyPoints(0.1)).toBe(100);
    expect(accuracyPoints(0.5)).toBe(50);
    expect(accuracyPoints(0.9)).toBe(20);
    expect(comboMultiplier(7)).toBe(1);
    expect(comboMultiplier(8)).toBe(1.5);
    expect(comboMultiplier(99)).toBe(3);
    expect(hitPoints('golden', 0.1, 0)).toBe(300);
    expect(hitPoints('normal', 0.1, 16)).toBe(200);
    expect(hitPoints('bomb', 0, 20)).toBe(-100);
  });
});
