import { bindZones, layoutZones } from '@/core/input';
import { Disposer, GameClock, createAudioService, createHapticsService, createRng } from '@/core/services';
import { TurnOrder, type HandoffOptions } from '@/core/turn';
import type {
  GameContext,
  GameInstance,
  GameManifest,
  GameModule,
  GameResult,
  Locale,
  Mode,
  Orientation,
  SessionPlayer,
} from './contract';
import { transition, type LifecycleEvent, type LifecycleState } from './lifecycle';
import { loadGameModule } from './loader';

/** Frame scheduler; injectable so the controller can be tested without a browser. */
export interface FrameScheduler {
  request(cb: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

const browserScheduler: FrameScheduler = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (h) => cancelAnimationFrame(h),
};

export interface SessionConfig {
  players: SessionPlayer[];
  mode: Mode;
  settings: Record<string, string>;
  modifiers: string[];
  seed: number;
}

export type PauseReason = 'user' | 'game' | 'hidden' | 'orientation';

export interface ControllerEvents {
  onState?(state: LifecycleState, info: { pauseReason?: PauseReason; error?: unknown }): void;
  onScores?(scores: Record<string, number>): void;
  onTimer?(ms: number | null): void;
  onFinish?(result: GameResult): void;
  /** Current turn player changed (pass & play indicators). */
  onTurn?(playerId: string): void;
  /** Show the pass-the-phone screen; resolve when the player taps ready. */
  onHandoff?(player: SessionPlayer, options: HandoffOptions): Promise<void>;
}

/** Device capabilities and preferences the platform passes to every game. */
export interface PlatformOptions {
  maxTouchPoints: number;
  soundEnabled: () => boolean;
  hapticsEnabled: () => boolean;
}

export interface ControllerOptions extends ControllerEvents {
  manifest: GameManifest;
  host: HTMLElement;
  session: SessionConfig;
  locale: Locale;
  getOrientation: () => Orientation;
  platform?: Partial<PlatformOptions>;
  scheduler?: FrameScheduler;
  loadModule?: (m: GameManifest) => Promise<GameModule>;
}

/** Dev-only registry of live controllers, used to verify there are no leaks between games. */
const live = new Set<GameController>();
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__playverse = {
    get liveGames() {
      return [...live].map((c) => ({ id: c.manifest.id, state: c.state, resources: c.resourceCount }));
    },
  };
}

/**
 * Owns one game's lifecycle: loading, mounting, the frame loop, pausing, results and
 * teardown. The UI (GameHost) drives it; the game talks back through GameContext.
 */
export class GameController {
  readonly manifest: GameManifest;
  private _state: LifecycleState = 'idle';
  private pauseReason: PauseReason | undefined;
  private instance: GameInstance | null = null;
  private disposer: Disposer;
  private clock: GameClock;
  private scores: Record<string, number> = {};
  private frameHandle: number | null = null;
  private lastFrameTime: number | null = null;
  private readonly scheduler: FrameScheduler;
  private readonly loadModule: (m: GameManifest) => Promise<GameModule>;
  private loadToken = 0;
  /** While > 0 (e.g. a handoff screen is up) game time is frozen without leaving `running`. */
  private holds = 0;
  private turnOrder: TurnOrder;

  constructor(private readonly opts: ControllerOptions) {
    this.manifest = opts.manifest;
    this.scheduler = opts.scheduler ?? browserScheduler;
    this.loadModule = opts.loadModule ?? loadGameModule;
    this.disposer = new Disposer((e) => this.fail(e));
    this.clock = new GameClock((e) => this.fail(e));
    this.turnOrder = new TurnOrder(opts.session.players.map((p) => p.id));
    this.resetScores();
    live.add(this);
  }

  get state(): LifecycleState {
    return this._state;
  }

  /** Live resources owned by the current game (0 after dispose). */
  get resourceCount(): number {
    return this.disposer.size + this.clock.pendingCount + (this.frameHandle === null ? 0 : 1);
  }

  async load(): Promise<void> {
    if (!this.go(this._state === 'error' ? 'retry' : 'load')) return;
    const token = ++this.loadToken;
    // Fresh resource tracker for a retry after an error.
    if (this.disposer.isDisposed) this.disposer = new Disposer((e) => this.fail(e));
    try {
      const mod = await this.loadModule(this.manifest);
      if (token !== this.loadToken || this._state !== 'loading') return; // disposed meanwhile
      const instance = await mod.mount(this.opts.host, this.createContext());
      if (token !== this.loadToken || this._state !== 'loading') {
        instance.dispose();
        return;
      }
      this.instance = instance;
      this.go('loaded');
    } catch (error) {
      if (token === this.loadToken) this.fail(error);
    }
  }

  start(): void {
    if (!this.instance || !this.go('start')) return;
    this.call(() => this.instance?.start());
    this.startLoop();
  }

  pause(reason: PauseReason = 'user'): void {
    if (this._state !== 'running') return;
    this.stopLoop();
    this.pauseReason = reason;
    this.go('pause');
    this.call(() => this.instance?.pause());
  }

  resume(): void {
    if (this._state !== 'paused') return;
    this.pauseReason = undefined;
    this.go('resume');
    this.call(() => this.instance?.resume());
    this.startLoop();
  }

  /** Back to ready with the same configuration (restart / rematch). */
  reset(): void {
    if (!this.instance || !this.go('reset')) return;
    this.stopLoop();
    this.clock.resetTime();
    this.holds = 0;
    this.turnOrder.reset();
    this.opts.onTurn?.(this.turnOrder.current);
    this.resetScores();
    this.opts.onTimer?.(null);
    this.call(() => this.instance?.reset());
  }

  dispose(): void {
    if (this._state === 'disposed') return;
    this.loadToken++;
    this.stopLoop();
    this.teardownInstance();
    this.go('dispose');
    live.delete(this);
    if (import.meta.env.DEV && this.resourceCount > 0) {
      console.warn(
        `[PLAYVERSE] "${this.manifest.id}" leaked ${this.resourceCount} resource(s) after dispose`,
      );
    }
  }

  // ---------------------------------------------------------------------------

  private createContext(): GameContext {
    const { session, locale, getOrientation, platform = {} } = this.opts;
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    return {
      players: session.players,
      mode: session.mode,
      settings: session.settings,
      modifiers: session.modifiers,
      rng: createRng(session.seed),
      locale,
      get orientation() {
        return getOrientation();
      },
      timer: {
        now: () => self.clock.now(),
        after: (ms, fn) => self.clock.after(ms, fn),
        every: (ms, fn) => self.clock.every(ms, fn),
      },
      get disposer() {
        return self.disposer;
      },
      hud: { setTimer: (ms) => self.opts.onTimer?.(ms) },
      input: {
        maxTouchPoints: platform.maxTouchPoints ?? 1,
        layoutZones: (count) => layoutZones(count, getOrientation()),
        bindZones: (element, zones, handlers) => bindZones(element, zones, handlers, self.disposer),
      },
      turns: {
        get order() {
          return self.turnOrder.order;
        },
        get current() {
          return self.turnOrder.current;
        },
        get round() {
          return self.turnOrder.round;
        },
        get turn() {
          return self.turnOrder.turn;
        },
        peekNext: () => self.turnOrder.peekNext(),
        next: () => {
          const id = self.turnOrder.next();
          self.opts.onTurn?.(id);
          return id;
        },
        reset: () => {
          self.turnOrder.reset();
          self.opts.onTurn?.(self.turnOrder.current);
        },
        handoff: (playerId, options = {}) => self.handoff(playerId ?? self.turnOrder.current, options),
      },
      audio: createAudioService(() => platform.soundEnabled?.() ?? false),
      haptics: createHapticsService(() => platform.hapticsEnabled?.() ?? false),
      onFrame: (cb) => self.clock.onFrame(cb),
      reportScore: (playerId, delta) => {
        if (!(playerId in self.scores) || !Number.isFinite(delta)) return;
        self.scores = { ...self.scores, [playerId]: (self.scores[playerId] ?? 0) + delta };
        self.opts.onScores?.(self.scores);
      },
      finish: (result) => {
        if (self._state !== 'running' && self._state !== 'paused') return;
        self.stopLoop();
        self.go('finish');
        self.opts.onFinish?.(result);
      },
      requestPause: () => self.pause('game'),
    };
  }

  private async handoff(playerId: string, options: HandoffOptions): Promise<void> {
    const player = this.opts.session.players.find((p) => p.id === playerId);
    if (!player || !this.opts.onHandoff) return;
    const token = this.loadToken;
    this.holds += 1;
    this.stopLoop();
    try {
      await this.opts.onHandoff(player, options);
    } finally {
      // Ignore if the game was reset/disposed while the screen was up.
      if (token === this.loadToken && this.holds > 0) {
        this.holds -= 1;
        if (this._state === 'running') this.startLoop();
      }
    }
  }

  private startLoop() {
    if (this.frameHandle !== null || this.holds > 0) return;
    this.lastFrameTime = null;
    const frame = (time: number) => {
      this.frameHandle = null;
      if (this._state !== 'running') return;
      const dt = this.lastFrameTime === null ? 0 : time - this.lastFrameTime;
      this.lastFrameTime = time;
      if (this.holds > 0) return; // loop restarts when the hold is released
      this.clock.tick(dt);
      if (this._state === 'running') this.frameHandle = this.scheduler.request(frame);
    };
    this.frameHandle = this.scheduler.request(frame);
  }

  private stopLoop() {
    if (this.frameHandle !== null) this.scheduler.cancel(this.frameHandle);
    this.frameHandle = null;
    this.lastFrameTime = null;
  }

  private teardownInstance() {
    const instance = this.instance;
    this.instance = null;
    if (instance) {
      try {
        instance.dispose();
      } catch (error) {
        console.error(error);
      }
    }
    this.disposer.dispose();
    this.clock.clear();
    this.opts.host.replaceChildren();
  }

  private fail(error: unknown) {
    if (this._state === 'disposed' || this._state === 'error') return;
    console.error(`[PLAYVERSE] game "${this.manifest.id}" failed`, error);
    this.stopLoop();
    this.teardownInstance();
    this.resetScores();
    this.go('fail', { error });
  }

  private call(fn: () => void) {
    try {
      fn();
    } catch (error) {
      this.fail(error);
    }
  }

  private resetScores() {
    this.scores = Object.fromEntries(this.opts.session.players.map((p) => [p.id, 0]));
    this.opts.onScores?.(this.scores);
  }

  private go(event: LifecycleEvent, info: { error?: unknown } = {}): boolean {
    const next = transition(this._state, event);
    if (!next) return false;
    this._state = next;
    this.opts.onState?.(next, { pauseReason: this.pauseReason, ...info });
    return true;
  }
}
