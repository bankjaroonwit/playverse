import { describe, expect, it } from 'vitest';
import { canTransition, transition, type LifecycleState } from './lifecycle';

describe('lifecycle state machine', () => {
  it('follows the happy path', () => {
    let s: LifecycleState = 'idle';
    for (const [event, expected] of [
      ['load', 'loading'],
      ['loaded', 'ready'],
      ['start', 'running'],
      ['pause', 'paused'],
      ['resume', 'running'],
      ['finish', 'finished'],
      ['reset', 'ready'],
      ['dispose', 'disposed'],
    ] as const) {
      s = transition(s, event)!;
      expect(s).toBe(expected);
    }
  });

  it('rejects invalid transitions', () => {
    expect(transition('idle', 'start')).toBeNull();
    expect(transition('ready', 'pause')).toBeNull();
    expect(transition('finished', 'resume')).toBeNull();
    expect(canTransition('loading', 'start')).toBe(false);
  });

  it('allows dispose from every live state and nothing after disposed', () => {
    for (const s of ['idle', 'loading', 'ready', 'running', 'paused', 'finished', 'error'] as const) {
      expect(transition(s, 'dispose')).toBe('disposed');
    }
    for (const e of ['load', 'start', 'retry', 'dispose'] as const) {
      expect(transition('disposed', e)).toBeNull();
    }
  });

  it('recovers from errors only via retry', () => {
    expect(transition('error', 'retry')).toBe('loading');
    expect(transition('error', 'load')).toBeNull();
  });
});
