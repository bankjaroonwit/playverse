import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  COINS_BONUS,
  MAX_STEPS,
  buildResult,
  canBank,
  makeStep,
  resolvePick,
  stepValue,
  torchDoor,
  type RunState,
} from './logic';

const fresh: RunState = { pot: 0, cleared: 0, shield: false, torch: false };

describe('one wrong choice rules', () => {
  it('builds steps with traps and items on safe doors only', () => {
    const rng = createRng(3);
    for (let i = 1; i <= 50; i++) {
      const s = makeStep(rng, (i % MAX_STEPS) + 1, { cursed: false, items: true });
      expect(s.doors).toBe(3);
      expect(s.traps).toHaveLength(1);
      if (s.item) expect(s.traps).not.toContain(s.item.door);
    }
  });

  it('gets nastier when cursed', () => {
    const rng = createRng(4);
    expect(makeStep(rng, 3, { cursed: true, items: false }).doors).toBe(3);
    const s = makeStep(rng, 4, { cursed: true, items: false });
    expect(s.doors).toBe(4);
    expect(s.traps).toHaveLength(2);
    expect(s.item).toBeNull();
  });

  it('grows the pot, honours items and busts on a trap', () => {
    const step = { index: 2, doors: 3, traps: [1], item: { door: 2, kind: 'coins' as const } };
    const safe = resolvePick(step, 2, { ...fresh, pot: 10, cleared: 1 }, false);
    expect(safe).toMatchObject({ kind: 'safe', gained: stepValue(2, false) + COINS_BONUS });
    if (safe.kind === 'safe') expect(safe.state.pot).toBe(10 + 20 + COINS_BONUS);
    expect(resolvePick(step, 1, { ...fresh, pot: 30 }, false)).toEqual({ kind: 'bust', lost: 30 });
    const shielded = resolvePick(step, 1, { ...fresh, pot: 30, shield: true }, false);
    expect(shielded.kind).toBe('shielded');
    if (shielded.kind === 'shielded') expect(shielded.state).toMatchObject({ pot: 30, shield: false });
  });

  it('only lets greedy runs bank every third step', () => {
    expect(canBank(0, false)).toBe(false);
    expect(canBank(1, false)).toBe(true);
    expect(canBank(2, true)).toBe(false);
    expect(canBank(3, true)).toBe(true);
    expect(stepValue(4, true)).toBe(60);
  });

  it('torch shows a safe door', () => {
    const step = makeStep(createRng(8), 1, { cursed: false, items: false });
    expect(step.traps).not.toContain(torchDoor(step));
    expect(buildResult({ a: 50, b: 80 }, { bestRun: 80, busts: 1 }).rankings[0]!.playerId).toBe('b');
  });
});
