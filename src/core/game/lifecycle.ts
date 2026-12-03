/**
 * Game lifecycle state machine (docs/GAME_CONTRACT.md §4). Pure — no side effects.
 */
export type LifecycleState =
  'idle' | 'loading' | 'ready' | 'running' | 'paused' | 'finished' | 'error' | 'disposed';

export type LifecycleEvent =
  'load' | 'loaded' | 'fail' | 'start' | 'pause' | 'resume' | 'finish' | 'reset' | 'retry' | 'dispose';

const TRANSITIONS: Record<LifecycleState, Partial<Record<LifecycleEvent, LifecycleState>>> = {
  idle: { load: 'loading', dispose: 'disposed' },
  loading: { loaded: 'ready', fail: 'error', dispose: 'disposed' },
  ready: { start: 'running', fail: 'error', dispose: 'disposed' },
  running: { pause: 'paused', finish: 'finished', reset: 'ready', fail: 'error', dispose: 'disposed' },
  paused: { resume: 'running', finish: 'finished', reset: 'ready', fail: 'error', dispose: 'disposed' },
  finished: { reset: 'ready', dispose: 'disposed' },
  error: { retry: 'loading', dispose: 'disposed' },
  disposed: {},
};

/** Next state, or null when the event is not allowed in this state. */
export function transition(state: LifecycleState, event: LifecycleEvent): LifecycleState | null {
  return TRANSITIONS[state][event] ?? null;
}

export function canTransition(state: LifecycleState, event: LifecycleEvent): boolean {
  return transition(state, event) !== null;
}
