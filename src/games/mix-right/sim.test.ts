import { describe, expect, it } from 'vitest';
import { familyOf } from './logic';
import { PaintSim } from './sim';

const run = (sim: PaintSim, ms: number) => {
  for (let t = 0; t < ms; t += 16) sim.step(16);
};

describe('paint sim', () => {
  it('spreads poured paint into a growing puddle', () => {
    const sim = new PaintSim();
    sim.startPour(100, -20, 0, 'blue');
    sim.addPaint(1);
    run(sim, 300);
    const small = sim.count;
    sim.addPaint(3);
    run(sim, 600);
    expect(sim.count).toBeGreaterThan(small);
  });

  it('blends paint where puddles meet, keeping the total paint the same', () => {
    const sim = new PaintSim();
    sim.startPour(100, -14, 0, 'blue');
    sim.addPaint(2.5);
    sim.startPour(140, 14, 0, 'yellow');
    sim.addPaint(2.5);
    sim.stopPour();
    run(sim, 1200); // let every splash land first
    const before = sim.totals();
    run(sim, 2500);
    const after = sim.totals();
    before.forEach((v, k) => expect(after[k]).toBeCloseTo(v, 3));
    expect(sim.colors().some((c) => familyOf(c) === 'green')).toBe(true);
  });
});
