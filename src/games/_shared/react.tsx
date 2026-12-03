import { useSyncExternalStore, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameContext, GameInstance } from '@/core/game/contract';

/**
 * Bridge between the imperative game contract and a React game UI.
 *
 * - `phase` follows the platform lifecycle (ready → running ⇄ paused).
 * - `epoch` increases on reset; the app is re-keyed by it so a restart always begins
 *   from fresh component state (the platform has already cleared timers and scores).
 * - Unmounting on dispose runs every effect cleanup.
 */
export type GamePhase = 'ready' | 'running' | 'paused';

export interface GameLife {
  phase: GamePhase;
  epoch: number;
}

export interface GameAppProps {
  ctx: GameContext;
  life: GameLife;
}

function createLifeStore() {
  let life: GameLife = { phase: 'ready', epoch: 0 };
  const listeners = new Set<() => void>();
  return {
    get: () => life,
    set(patch: Partial<GameLife>) {
      life = { ...life, ...patch };
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export function mountReact(
  host: HTMLElement,
  ctx: GameContext,
  App: ComponentType<GameAppProps>,
): GameInstance {
  const store = createLifeStore();
  const container = document.createElement('div');
  container.style.cssText = 'position:absolute;inset:0;';
  host.appendChild(container);
  const root = createRoot(container);

  function Bridge() {
    const life = useSyncExternalStore(store.subscribe, store.get);
    return <App key={life.epoch} ctx={ctx} life={life} />;
  }

  // No StrictMode: its double-run of effects would open the pass-the-phone screen twice,
  // and a handoff cannot be cancelled once shown.
  root.render(<Bridge />);

  return {
    start: () => store.set({ phase: 'running' }),
    pause: () => store.set({ phase: 'paused' }),
    resume: () => store.set({ phase: 'running' }),
    reset: () => store.set({ phase: 'ready', epoch: store.get().epoch + 1 }),
    // dispose() is called from the platform's own React commit (GameHost unmounting);
    // unmounting a second root synchronously there makes React warn about a race.
    dispose: () => queueMicrotask(() => root.unmount()),
  };
}

/** Promise that resolves after `ms` of game time (freezes while paused). */
export function waitGame(ctx: GameContext, ms: number): Promise<void> {
  return new Promise((resolve) => ctx.timer.after(ms, resolve));
}
