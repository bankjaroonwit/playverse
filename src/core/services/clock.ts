/**
 * Game-time clock owned by the platform. It only advances while the game is running,
 * so timers and frame callbacks freeze automatically on pause (docs/GAME_CONTRACT.md §3).
 */
export type FrameCallback = (dtMs: number, nowMs: number) => void;

export interface TimerService {
  /** Milliseconds of running (unpaused) game time since start/reset. */
  now(): number;
  /** Run once after `ms` of game time. Returns cancel. */
  after(ms: number, fn: () => void): () => void;
  /** Run every `ms` of game time. Returns cancel. */
  every(ms: number, fn: () => void): () => void;
}

interface Timer {
  at: number;
  interval: number | null;
  fn: () => void;
}

/** Longest step a single frame may advance; protects physics/timers after a stall. */
export const MAX_FRAME_MS = 100;

export class GameClock implements TimerService {
  private elapsed = 0;
  private timers = new Set<Timer>();
  private frames = new Set<FrameCallback>();

  constructor(private readonly onError: (error: unknown) => void) {}

  now(): number {
    return this.elapsed;
  }

  after(ms: number, fn: () => void): () => void {
    const timer: Timer = { at: this.elapsed + Math.max(0, ms), interval: null, fn };
    this.timers.add(timer);
    return () => this.timers.delete(timer);
  }

  every(ms: number, fn: () => void): () => void {
    const interval = Math.max(1, ms);
    const timer: Timer = { at: this.elapsed + interval, interval, fn };
    this.timers.add(timer);
    return () => this.timers.delete(timer);
  }

  onFrame(cb: FrameCallback): () => void {
    this.frames.add(cb);
    return () => this.frames.delete(cb);
  }

  /** Advance game time. Called by the controller's frame loop only while running. */
  tick(rawDtMs: number): void {
    const dt = Math.min(Math.max(rawDtMs, 0), MAX_FRAME_MS);
    this.elapsed += dt;
    for (const timer of [...this.timers]) {
      // Repeating timers catch up if a frame spans several intervals.
      while (this.timers.has(timer) && timer.at <= this.elapsed) {
        if (timer.interval === null) this.timers.delete(timer);
        else timer.at += timer.interval;
        this.safe(timer.fn);
      }
    }
    for (const cb of [...this.frames]) {
      if (this.frames.has(cb)) this.safe(() => cb(dt, this.elapsed));
    }
  }

  /**
   * Restart game time at zero and cancel pending timers (used by reset).
   * Frame subscriptions survive: they belong to the mounted game, not to one round.
   */
  resetTime(): void {
    this.elapsed = 0;
    this.timers.clear();
  }

  /** Drop everything (used by dispose). */
  clear(): void {
    this.elapsed = 0;
    this.timers.clear();
    this.frames.clear();
  }

  get pendingCount(): number {
    return this.timers.size + this.frames.size;
  }

  private safe(fn: () => void) {
    try {
      fn();
    } catch (error) {
      this.onError(error);
    }
  }
}
