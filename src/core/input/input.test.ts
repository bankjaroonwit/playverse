import { describe, expect, it } from 'vitest';
import { layoutZones, PointerOwnership, zoneAt } from '.';

describe('layoutZones', () => {
  it.each([1, 2, 3, 4])('tiles the full area without overlap for %i players', (n) => {
    for (const o of ['portrait', 'landscape'] as const) {
      const zones = layoutZones(n, o);
      expect(zones).toHaveLength(n);
      const area = zones.reduce((sum, z) => sum + z.w * z.h, 0);
      expect(area).toBeCloseTo(1);
      // every sample point belongs to exactly one zone
      for (let x = 0.05; x < 1; x += 0.1)
        for (let y = 0.05; y < 1; y += 0.1) {
          const hits = zones.filter((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h);
          expect(hits).toHaveLength(1);
        }
    }
  });

  it('turns the far side toward its player in portrait', () => {
    const [bottom, top] = layoutZones(2, 'portrait');
    expect(bottom!.rotate).toBe(0);
    expect(top!.rotate).toBe(180);
  });

  it('refuses more than the same-screen cap', () => {
    expect(() => layoutZones(5, 'portrait')).toThrow();
  });
});

describe('zoneAt and ownership', () => {
  it('finds the zone under a point', () => {
    const zones = layoutZones(2, 'portrait');
    expect(zoneAt(zones, 0.5, 0.9)).toBe(0);
    expect(zoneAt(zones, 0.5, 0.1)).toBe(1);
    expect(zoneAt(zones, 1.2, 0.1)).toBe(-1);
  });

  it('keeps a pointer with the zone where it started', () => {
    const own = new PointerOwnership();
    own.claim(7, 0);
    own.claim(8, 1);
    own.claim(9, 1);
    expect(own.owner(7)).toBe(0);
    expect(own.countIn(1)).toBe(2);
    expect(own.release(8)).toBe(1);
    expect(own.size).toBe(2);
  });
});
