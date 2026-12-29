/**
 * Refreshes cached access context when the user comes back to the app.
 *
 * Browsers fire both `focus` and `visibilitychange` when a tab is brought to
 * the foreground, so the callback is throttled (leading edge) to run at most
 * once per window. The helper is framework-agnostic and easy to unit test.
 */
export const DEFAULT_ACCESS_REFRESH_MIN_INTERVAL_MS = 2_000;

export interface AccessRefreshOptions {
  /** Injectable for tests and non-browser environments. */
  win?: Window;
  doc?: Document;
  /** Minimum time between two refresh callbacks. */
  minIntervalMs?: number;
}

export class AccessRefresh {
  private readonly win: Window | null;
  private readonly doc: Document | null;
  private readonly minIntervalMs: number;

  private callback: (() => void | Promise<void>) | null = null;
  private cooldown: ReturnType<typeof setTimeout> | null = null;
  private listening = false;

  constructor(options: AccessRefreshOptions = {}) {
    this.win = options.win ?? (typeof window === 'undefined' ? null : window);
    this.doc = options.doc ?? (typeof document === 'undefined' ? null : document);
    this.minIntervalMs = Math.max(
      0,
      options.minIntervalMs ?? DEFAULT_ACCESS_REFRESH_MIN_INTERVAL_MS,
    );
  }

  start(callback: () => void | Promise<void>): void {
    this.callback = callback;
    this.attach();
  }

  /** Removes every listener and pending cooldown. Safe to call more than once. */
  stop(): void {
    this.detach();
    this.callback = null;
    if (this.cooldown !== null) {
      clearTimeout(this.cooldown);
      this.cooldown = null;
    }
  }

  private attach(): void {
    if (this.listening || !this.win || !this.doc) {
      return;
    }
    this.win.addEventListener('focus', this.handleFocus);
    this.doc.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.listening = true;
  }

  private detach(): void {
    if (!this.listening) {
      return;
    }
    this.win?.removeEventListener('focus', this.handleFocus);
    this.doc?.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.listening = false;
  }

  private readonly handleFocus = (): void => {
    this.trigger();
  };

  private readonly handleVisibilityChange = (): void => {
    if (this.doc?.visibilityState === 'visible') {
      this.trigger();
    }
  };

  private trigger(): void {
    if (!this.callback || this.cooldown !== null) {
      return;
    }
    this.cooldown = setTimeout(() => {
      this.cooldown = null;
    }, this.minIntervalMs);

    try {
      const result = this.callback();
      if (result && typeof result.catch === 'function') {
        void result.catch(() => undefined);
      }
    } catch {
      // A background refresh must never break the current view.
    }
  }
}
