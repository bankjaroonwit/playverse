import { describe, expect, it, vi } from 'vitest';
import { GameClock, MAX_FRAME_MS } from './clock';
import { Disposer } from './disposer';
import { createRng, seedFromString } from './rng';

describe('Disposer', () => {
  it('runs cleanups newest-first and reaches size 0', () => {
    const order: number[] = [];
    const d = new Disposer();
    d.add(() => order.push(1));
    d.add(() => order.push(2));
    expect(d.size).toBe(2);
    d.dispose();
    expect(order).toEqual([2, 1]);
    expect(d.size).toBe(0);
  });

  it('removes event listeners and reports handler errors instead of throwing', () => {
    const onError = vi.fn();
    const d = new Disposer(onError);
    const target = new EventTarget();
    const handler = vi.fn(() => {
      throw new Error('boom');
    });
    d.listen(target, 'ping', handler);
    target.dispatchEvent(new Event('ping'));
    expect(handler).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
    d.dispose();
    target.dispatchEvent(new Event('ping'));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('cleans up resources added after dispose immediately', () => {
    const d = new Disposer();
    d.dispose();
    const cleanup = vi.fn();
    d.add(cleanup);
    expect(cleanup).toHaveBeenCalled();
    expect(d.size).toBe(0);
  });

  it('lets a resource be released early', () => {
    const d = new Disposer();
    const cleanup = vi.fn();
    const release = d.add(cleanup);
    release();
    release();
    d.dispose();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});

describe('GameClock', () => {
  it('fires timers in game time and clamps long frames', () => {
    const clock = new GameClock(() => {});
    const once = vi.fn();
    const repeat = vi.fn();
    clock.after(150, once);
    clock.every(50, repeat);
    clock.tick(5000); // a stall counts as MAX_FRAME_MS only
    expect(clock.now()).toBe(MAX_FRAME_MS);
    expect(once).not.toHaveBeenCalled();
    clock.tick(60);
    expect(once).toHaveBeenCalledTimes(1);
    expect(repeat).toHaveBeenCalledTimes(3);
  });

  it('keeps frame subscriptions on resetTime but drops timers', () => {
    const clock = new GameClock(() => {});
    const frame = vi.fn();
    const timer = vi.fn();
    clock.onFrame(frame);
    clock.after(10, timer);
    clock.resetTime();
    clock.tick(20);
    expect(clock.now()).toBe(20);
    expect(frame).toHaveBeenCalledTimes(1);
    expect(timer).not.toHaveBeenCalled();
    clock.clear();
    expect(clock.pendingCount).toBe(0);
  });
});

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
  });

  it('keeps ints within bounds and shuffles without losing items', () => {
    const r = createRng(seedFromString('daily:2026-12-03'));
    for (let i = 0; i < 500; i++) {
      const n = r.int(1, 6);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
    }
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('hashes strings stably', () => {
    expect(seedFromString('abc')).toBe(seedFromString('abc'));
    expect(seedFromString('abc')).not.toBe(seedFromString('abd'));
  });
});
