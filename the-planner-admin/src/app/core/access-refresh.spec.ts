import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessRefresh } from './access-refresh';

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

describe('AccessRefresh', () => {
  let refresh: AccessRefresh | undefined;

  const createRefresh = (options?: { minIntervalMs?: number }): AccessRefresh => {
    refresh = new AccessRefresh(options);
    return refresh;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility('visible');
  });

  afterEach(() => {
    refresh?.stop();
    refresh = undefined;
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('refreshes when the window gains focus', () => {
    const subject = createRefresh();
    const callback = vi.fn();

    subject.start(callback);
    window.dispatchEvent(new Event('focus'));

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the document becomes visible and ignores hidden changes', () => {
    const subject = createRefresh();
    const callback = vi.fn();

    subject.start(callback);

    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(callback).not.toHaveBeenCalled();

    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('deduplicates focus and visibility events inside the debounce window', () => {
    const subject = createRefresh({ minIntervalMs: 2_000 });
    const callback = vi.fn();

    subject.start(callback);

    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(callback).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1_999);
    window.dispatchEvent(new Event('focus'));
    expect(callback).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    window.dispatchEvent(new Event('focus'));
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('removes its listeners and pending cooldown on stop', () => {
    const subject = createRefresh({ minIntervalMs: 2_000 });
    const callback = vi.fn();

    subject.start(callback);
    window.dispatchEvent(new Event('focus'));
    expect(callback).toHaveBeenCalledTimes(1);

    subject.stop();
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(5_000);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('replaces the callback without stacking duplicate listeners', () => {
    const subject = createRefresh();
    const first = vi.fn();
    const second = vi.fn();

    subject.start(first);
    subject.start(second);
    window.dispatchEvent(new Event('focus'));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('swallows failed background refreshes', async () => {
    const subject = createRefresh();
    const callback = vi.fn().mockRejectedValue(new Error('offline'));

    subject.start(callback);
    window.dispatchEvent(new Event('focus'));
    await Promise.resolve();
    await Promise.resolve();

    expect(callback).toHaveBeenCalledTimes(1);
  });
});
