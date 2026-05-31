'use client';

import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deriveKeyboardViewportState,
  KeyboardViewportProvider,
} from './keyboard-viewport.js';

const getTelegramViewportMetricsMock = vi.fn();
const telegramEventHandlers = new Map<string, () => void>();
const removeTelegramViewportListenerMock = vi.fn();
const visualViewportHandlers = new Map<string, EventListener>();
const addVisualViewportListenerMock = vi.fn(
  (event: string, callback: EventListener) => {
    visualViewportHandlers.set(event, callback);
  },
);
const removeVisualViewportListenerMock = vi.fn(
  (event: string, callback: EventListener) => {
    if (visualViewportHandlers.get(event) === callback) {
      visualViewportHandlers.delete(event);
    }
  },
);

vi.mock('./telegram-webapp.js', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('./telegram-webapp.js')>();
  return {
    ...original,
    getTelegramViewportMetrics: (...args: unknown[]) =>
      getTelegramViewportMetricsMock(...args),
    getTelegramWebApp: () => ({
      viewportHeight: 640,
      viewportStableHeight: 640,
    }),
    getViewportHeight: () => 640,
    onTelegramEvent: (event: string, callback: () => void) => {
      telegramEventHandlers.set(event, callback);
      return () => {
        telegramEventHandlers.delete(event);
        removeTelegramViewportListenerMock();
      };
    },
  };
});

function ContextProbe() {
  return (
    <div>
      <div data-keyboard-scroll-container="true" data-testid="scroll-container">
        <textarea data-testid="field" />
      </div>
    </div>
  );
}

describe('KeyboardViewportProvider', () => {
  beforeEach(() => {
    getTelegramViewportMetricsMock.mockReset();
    telegramEventHandlers.clear();
    visualViewportHandlers.clear();
    addVisualViewportListenerMock.mockClear();
    removeVisualViewportListenerMock.mockClear();
    removeTelegramViewportListenerMock.mockClear();
    document.documentElement.style.removeProperty('--app-viewport-height');
    document.documentElement.style.removeProperty(
      '--app-keyboard-inset-bottom',
    );
    delete document.documentElement.dataset.keyboardOpen;

    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: {
        addEventListener: addVisualViewportListenerMock,
        height: 640,
        offsetTop: 0,
        removeEventListener: removeVisualViewportListenerMock,
        width: 390,
      },
    });
  });

  it('derives keyboard state from stable and visible viewport values', () => {
    expect(
      deriveKeyboardViewportState({
        browserViewportHeight: 400,
        browserViewportOffsetTop: 0,
        layoutViewportHeight: 640,
        nativeViewportHeight: 640,
        textInputActive: true,
      }),
    ).toEqual({
      keyboardInsetBottom: 240,
      keyboardOpen: true,
      textInputActive: true,
      viewportHeight: 640,
    });
  });

  it('publishes the stable viewport contract and subscribes to viewport events', async () => {
    getTelegramViewportMetricsMock.mockReturnValue({
      height: 640,
      stableHeight: 640,
    });

    render(
      <KeyboardViewportProvider viewportHeight={640}>
        <ContextProbe />
      </KeyboardViewportProvider>,
    );

    await waitFor(() => {
      expect(
        document.documentElement.style.getPropertyValue(
          '--app-viewport-height',
        ),
      ).toBe('640px');
    });

    expect(addVisualViewportListenerMock).toHaveBeenCalledTimes(2);
    expect(telegramEventHandlers.has('viewportChanged')).toBe(true);
  });

  it('cleans up listeners and root contract on unmount', async () => {
    getTelegramViewportMetricsMock.mockReturnValue({
      height: 640,
      stableHeight: 640,
    });

    const { unmount } = render(
      <KeyboardViewportProvider viewportHeight={640}>
        <ContextProbe />
      </KeyboardViewportProvider>,
    );

    await waitFor(() => {
      expect(
        document.documentElement.style.getPropertyValue(
          '--app-viewport-height',
        ),
      ).toBe('640px');
    });

    unmount();

    expect(
      document.documentElement.style.getPropertyValue('--app-viewport-height'),
    ).toBe('');
    expect(removeVisualViewportListenerMock).toHaveBeenCalledTimes(2);
    expect(removeTelegramViewportListenerMock).toHaveBeenCalled();
  });
});
