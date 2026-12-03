/**
 * Tracks every resource a game creates (listeners, timers, observers, custom cleanups)
 * so the platform can tear it all down on dispose and detect leaks.
 * See docs/ARCHITECTURE.md §6.
 */
export class Disposer {
  private cleanups = new Set<() => void>();
  private disposed = false;

  constructor(private readonly onError: (error: unknown) => void = (e) => console.error(e)) {}

  /** Number of live resources. Must be 0 after dispose(). */
  get size(): number {
    return this.cleanups.size;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  /** Register a cleanup function. Returns a function that runs and unregisters it early. */
  add(cleanup: () => void): () => void {
    if (this.disposed) {
      // Resource created after dispose (e.g. late async work): clean it up immediately.
      this.safeRun(cleanup);
      return () => {};
    }
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      this.cleanups.delete(run);
      this.safeRun(cleanup);
    };
    this.cleanups.add(run);
    return run;
  }

  /** addEventListener that is removed automatically. Handler errors are reported, not thrown. */
  listen<K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): () => void;
  listen(
    target: EventTarget,
    type: string,
    handler: (event: Event) => void,
    options?: AddEventListenerOptions,
  ): () => void;
  listen(
    target: EventTarget,
    type: string,
    handler: (event: never) => void,
    options?: AddEventListenerOptions,
  ) {
    const wrapped = (event: Event) => {
      try {
        (handler as (e: Event) => void)(event);
      } catch (error) {
        this.onError(error);
      }
    };
    target.addEventListener(type, wrapped, options);
    return this.add(() => target.removeEventListener(type, wrapped, options));
  }

  /** setTimeout that is cleared automatically. Prefer ctx.timer.after() for gameplay (it pauses). */
  timeout(fn: () => void, ms: number): () => void {
    let cancel: () => void = () => {};
    const id = setTimeout(() => {
      cancel();
      try {
        fn();
      } catch (error) {
        this.onError(error);
      }
    }, ms);
    cancel = this.add(() => clearTimeout(id));
    return cancel;
  }

  /** ResizeObserver that is disconnected automatically. */
  observeResize(target: Element, callback: (entry: ResizeObserverEntry) => void): () => void {
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      try {
        callback(entry);
      } catch (error) {
        this.onError(error);
      }
    });
    observer.observe(target);
    return this.add(() => observer.disconnect());
  }

  /** Run every cleanup (newest first). Safe to call more than once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const run of [...this.cleanups].reverse()) run();
    this.cleanups.clear();
  }

  private safeRun(fn: () => void) {
    try {
      fn();
    } catch (error) {
      this.onError(error);
    }
  }
}
