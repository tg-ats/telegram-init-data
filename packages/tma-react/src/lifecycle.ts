'use client';

import { isTelegramEnvironment } from './telegram-webapp.js';
import { subscribeToTelegramVisibility } from './telegram-visibility.js';

export type AppLifecycleEvent =
  | { kind: 'app-foreground'; previousStateDurationMs: number }
  | { kind: 'app-background'; previousStateDurationMs: number }
  | { kind: 'app-terminating' };

export type AppLifecycleListener = (event: AppLifecycleEvent) => void;

type Direction = 'foreground' | 'background';

const listeners = new Set<AppLifecycleListener>();
let attached = false;
let detach: (() => void) | null = null;
let direction: Direction = 'foreground';
let lastChangedAt = 0;

function emit(event: AppLifecycleEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      /* listener errors must not break the bus */
    }
  }
}

function transitionTo(next: Direction, now: number): void {
  if (next === direction) return;
  const previousStateDurationMs = Math.max(0, now - lastChangedAt);
  direction = next;
  lastChangedAt = now;
  emit(
    next === 'foreground'
      ? { kind: 'app-foreground', previousStateDurationMs }
      : { kind: 'app-background', previousStateDurationMs },
  );
}

function ensureAttached(): void {
  if (attached) return;
  attached = true;
  direction = 'foreground';
  lastChangedAt = Date.now();

  let detachVisibility: (() => void) | null = null;
  if (isTelegramEnvironment()) {
    detachVisibility = subscribeToTelegramVisibility((isVisible) => {
      transitionTo(isVisible ? 'foreground' : 'background', Date.now());
    });
  }
  if (!detachVisibility && typeof document !== 'undefined') {
    const handler = () => {
      if (document.visibilityState === 'hidden') {
        transitionTo('background', Date.now());
      } else if (document.visibilityState === 'visible') {
        transitionTo('foreground', Date.now());
      }
    };
    document.addEventListener('visibilitychange', handler);
    detachVisibility = () =>
      document.removeEventListener('visibilitychange', handler);
  }

  let detachPageHide: (() => void) | null = null;
  if (typeof window !== 'undefined') {
    const handler = () => {
      transitionTo('background', Date.now());
      emit({ kind: 'app-terminating' });
    };
    window.addEventListener('pagehide', handler);
    detachPageHide = () => window.removeEventListener('pagehide', handler);
  }

  detach = () => {
    detachVisibility?.();
    detachPageHide?.();
    detach = null;
    attached = false;
  };
}

export function subscribeAppLifecycle(
  listener: AppLifecycleListener,
): () => void {
  ensureAttached();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAppLifecycleDirection(): Direction {
  return direction;
}

export function __resetAppLifecycleForTests(): void {
  detach?.();
  listeners.clear();
  direction = 'foreground';
  lastChangedAt = 0;
}
