'use client';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const isTelegramEnvironmentSpy = vi.fn<() => boolean>();
const subscribeToTelegramVisibilitySpy =
  vi.fn<
    (listener: (isVisible: boolean) => void) => (() => void) | null | undefined
  >();

vi.mock('./telegram-webapp.js', () => ({
  isTelegramEnvironment: () => isTelegramEnvironmentSpy(),
}));

vi.mock('./telegram-visibility.js', () => ({
  subscribeToTelegramVisibility: (listener: (isVisible: boolean) => void) =>
    subscribeToTelegramVisibilitySpy(listener),
}));

import {
  __resetAppLifecycleForTests,
  type AppLifecycleEvent,
  getAppLifecycleDirection,
  subscribeAppLifecycle,
} from './lifecycle.js';

function installTelegramVisibility(): {
  emit: (visible: boolean) => void;
  detach: ReturnType<typeof vi.fn>;
} {
  isTelegramEnvironmentSpy.mockReturnValue(true);
  let listener: ((isVisible: boolean) => void) | null = null;
  const detach = vi.fn();
  subscribeToTelegramVisibilitySpy.mockImplementation((cb) => {
    listener = cb;
    return detach;
  });
  return {
    emit: (visible: boolean) => listener?.(visible),
    detach,
  };
}

describe('app lifecycle bus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-20T00:00:00.000Z'));
    isTelegramEnvironmentSpy.mockReset().mockReturnValue(false);
    subscribeToTelegramVisibilitySpy.mockReset();
    __resetAppLifecycleForTests();
  });

  afterEach(() => {
    __resetAppLifecycleForTests();
    vi.useRealTimers();
  });

  it('starts in foreground', () => {
    subscribeAppLifecycle(() => {});
    expect(getAppLifecycleDirection()).toBe('foreground');
  });

  it('emits app-background on Telegram visibility hide', () => {
    const { emit } = installTelegramVisibility();
    const events: AppLifecycleEvent[] = [];
    subscribeAppLifecycle((event) => events.push(event));
    vi.advanceTimersByTime(5_000);

    emit(false);

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({
      kind: 'app-background',
      previousStateDurationMs: 5_000,
    });
  });

  it('falls back to document.visibilitychange outside Telegram', () => {
    const events: AppLifecycleEvent[] = [];
    subscribeAppLifecycle((event) => events.push(event));

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(events).toHaveLength(1);
    expect(events[0]?.kind).toBe('app-background');
  });
});
