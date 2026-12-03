import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameContext, GameInstance, GameManifest, GameModule } from './contract';
import { GameController, type FrameScheduler } from './controller';
import type { LifecycleState } from './lifecycle';

/** Manual frame scheduler: tests advance frames explicitly. */
function manualScheduler() {
  let queue = new Map<number, (t: number) => void>();
  let next = 1;
  let time = 0;
  const scheduler: FrameScheduler = {
    request: (cb) => {
      queue.set(next, cb);
      return next++;
    },
    cancel: (h) => void queue.delete(h),
  };
  return {
    scheduler,
    frame(dt = 16) {
      time += dt;
      const q = queue;
      queue = new Map();
      q.forEach((cb) => cb(time));
    },
    get pending() {
      return queue.size;
    },
  };
}

function fakeHost() {
  return { replaceChildren: vi.fn() } as unknown as HTMLElement;
}

const players = [
  { id: 'p1', name: 'A', avatarId: 'blob', color: { hex: '#000', onHex: '#fff', shape: 'circle' as const } },
];

function setup(
  mount: (host: HTMLElement, ctx: GameContext) => GameInstance,
  extra: Partial<ConstructorParameters<typeof GameController>[0]> = {},
  sessionPlayers = players,
) {
  const frames = manualScheduler();
  const states: LifecycleState[] = [];
  const onFinish = vi.fn();
  const manifest = { id: 'probe' } as GameManifest;
  const mod: GameModule = { mount };
  const controller = new GameController({
    manifest,
    host: fakeHost(),
    session: { players: sessionPlayers, mode: 'solo', settings: {}, modifiers: [], seed: 1 },
    locale: 'th',
    getOrientation: () => 'portrait',
    scheduler: frames.scheduler,
    loadModule: async () => mod,
    onState: (s) => states.push(s),
    onFinish,
    ...extra,
  });
  return { controller, frames, states, onFinish };
}

function instance(): GameInstance & Record<string, ReturnType<typeof vi.fn>> {
  return { start: vi.fn(), pause: vi.fn(), resume: vi.fn(), reset: vi.fn(), dispose: vi.fn() };
}

describe('GameController', () => {
  let inst: ReturnType<typeof instance>;
  beforeEach(() => {
    inst = instance();
  });

  it('runs the full lifecycle and leaves no resources behind', async () => {
    let ctx!: GameContext;
    const { controller, frames, states } = setup((_h, c) => {
      ctx = c;
      c.disposer.add(() => {});
      c.onFrame(() => {});
      c.timer.every(100, () => {});
      return inst;
    });
    await controller.load();
    expect(controller.state).toBe('ready');
    controller.start();
    frames.frame();
    expect(inst.start).toHaveBeenCalled();
    controller.pause();
    expect(frames.pending).toBe(0); // no frame loop while paused
    controller.resume();
    expect(frames.pending).toBe(1);
    controller.reset();
    expect(inst.reset).toHaveBeenCalled();
    expect(ctx.timer.now()).toBe(0);
    controller.dispose();
    expect(inst.dispose).toHaveBeenCalled();
    expect(controller.resourceCount).toBe(0);
    expect(states).toEqual(['loading', 'ready', 'running', 'paused', 'running', 'ready', 'disposed']);
  });

  it('freezes game time while paused', async () => {
    let ctx!: GameContext;
    const { controller, frames } = setup((_h, c) => {
      ctx = c;
      return inst;
    });
    await controller.load();
    controller.start();
    frames.frame(0);
    frames.frame(50);
    expect(ctx.timer.now()).toBe(50);
    controller.pause();
    frames.frame(5000);
    controller.resume();
    frames.frame(10); // first frame after resume has dt 0
    frames.frame(20);
    expect(ctx.timer.now()).toBe(70);
  });

  it('delivers results and accumulates scores only for known players', async () => {
    let ctx!: GameContext;
    const onScores = vi.fn();
    const { controller, onFinish } = setup((_h, c) => {
      ctx = c;
      return inst;
    });
    (controller as unknown as { opts: { onScores: typeof onScores } }).opts.onScores = onScores;
    await controller.load();
    controller.start();
    ctx.reportScore('p1', 2);
    ctx.reportScore('ghost', 5);
    ctx.reportScore('p1', Number.NaN);
    expect(onScores).toHaveBeenLastCalledWith({ p1: 2 });
    const result = {
      rankings: [{ playerId: 'p1', rawScore: 2, placement: 1 }],
      scoreUnit: 'points' as const,
    };
    ctx.finish(result);
    ctx.finish(result); // ignored the second time
    expect(controller.state).toBe('finished');
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('moves to error when mount throws, and retry recovers', async () => {
    let attempts = 0;
    const { controller } = setup(() => {
      if (attempts++ === 0) throw new Error('mount failed');
      return inst;
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await controller.load();
    expect(controller.state).toBe('error');
    await controller.load();
    expect(controller.state).toBe('ready');
  });

  it('turns a throwing frame callback into an error state with full teardown', async () => {
    const { controller, frames } = setup((_h, c) => {
      c.onFrame(() => {
        throw new Error('frame crash');
      });
      return inst;
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await controller.load();
    controller.start();
    frames.frame();
    expect(controller.state).toBe('error');
    expect(inst.dispose).toHaveBeenCalled();
    expect(controller.resourceCount).toBe(0);
  });

  it('does not mount a game disposed while loading', async () => {
    const mount = vi.fn(() => inst);
    const { controller } = setup(mount);
    const loading = controller.load();
    controller.dispose();
    await loading;
    expect(mount).not.toHaveBeenCalled();
    expect(controller.state).toBe('disposed');
  });

  it('freezes game time during a handoff and resumes afterwards', async () => {
    let ctx!: GameContext;
    let release!: () => void;
    const onHandoff = vi.fn(() => new Promise<void>((r) => (release = r)));
    const two = [players[0]!, { ...players[0]!, id: 'p2', name: 'B' }];
    const onTurn = vi.fn();
    const { controller, frames } = setup(
      (_h, c) => {
        ctx = c;
        return inst;
      },
      { onHandoff, onTurn },
      two,
    );
    await controller.load();
    controller.start();
    frames.frame(0);
    frames.frame(30);
    expect(ctx.turns.next()).toBe('p2');
    expect(onTurn).toHaveBeenLastCalledWith('p2');
    const done = ctx.turns.handoff();
    expect(onHandoff).toHaveBeenCalledWith(two[1], {});
    expect(frames.pending).toBe(0); // loop stopped while the screen is up
    expect(controller.state).toBe('running');
    release();
    await done;
    expect(frames.pending).toBe(1);
    frames.frame(10);
    frames.frame(20);
    expect(ctx.timer.now()).toBe(50);
  });

  it('exposes zone layouts and device touch points to games', async () => {
    let ctx!: GameContext;
    const { controller } = setup(
      (_h, c) => {
        ctx = c;
        return inst;
      },
      { platform: { maxTouchPoints: 5 } },
    );
    await controller.load();
    expect(ctx.input.maxTouchPoints).toBe(5);
    expect(ctx.input.layoutZones(2)).toHaveLength(2);
    expect(ctx.haptics.supported).toBe(false); // no navigator.vibrate in tests
  });
});
