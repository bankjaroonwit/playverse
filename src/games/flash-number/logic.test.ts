import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/services';
import {
  MAX_DIGITS,
  SPEEDS,
  START_DIGITS,
  digitsFor,
  digitsRight,
  flashMsFor,
  makeNumber,
  noiseMask,
  pointsFor,
} from './logic';

describe('difficulty', () => {
  it('adds a digit every second right answer, up to the cap', () => {
    expect([0, 1, 2, 3, 4].map(digitsFor)).toEqual([3, 3, 4, 4, 5]);
    expect(digitsFor(0)).toBe(START_DIGITS);
    expect(digitsFor(500)).toBe(MAX_DIGITS);
  });

  it('flashes shorter each level but never below the floor', () => {
    expect(flashMsFor(0, 'normal')).toBe(SPEEDS.normal.startMs);
    expect(flashMsFor(1, 'normal')).toBeLessThan(flashMsFor(0, 'normal'));
    expect(flashMsFor(100, 'insane')).toBe(SPEEDS.insane.minMs);
    expect(flashMsFor(0, 'insane')).toBeLessThan(flashMsFor(0, 'fast'));
  });
});

describe('numbers', () => {
  it('has the asked length and never a leading zero', () => {
    const rng = createRng(4);
    for (let i = 0; i < 200; i++) {
      const n = makeNumber(rng, 6);
      expect(n).toMatch(/^[1-9]\d{5}$/);
    }
    expect(noiseMask(rng, 5)).toMatch(/^\d{5}$/);
  });

  it('scores 10 per digit and counts digits in place', () => {
    expect(pointsFor(4)).toBe(40);
    expect(digitsRight('12345', '12045')).toBe(4);
    expect(digitsRight('12345', '')).toBe(0);
  });
});
