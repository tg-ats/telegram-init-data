import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackNavigationOptions } from './back-button.js';
import { useTelegramBackButton } from './use-telegram-back-button.js';

const { popSpy, pushSpy } = vi.hoisted(() => ({
  popSpy: vi.fn(),
  pushSpy: vi.fn(),
}));

vi.mock('./back-button.js', () => ({
  backButtonManager: {
    pop: popSpy,
    push: pushSpy,
  },
}));

describe('useTelegramBackButton', () => {
  beforeEach(() => {
    popSpy.mockReset();
    pushSpy.mockReset();
  });

  it('keeps one native registration while updating the active handler', () => {
    const firstHandler = vi.fn();
    const secondHandler = vi.fn();
    const { rerender } = renderHook(
      ({ onBack }: { onBack: (options: BackNavigationOptions) => void }) =>
        useTelegramBackButton(true, onBack),
      {
        initialProps: {
          onBack: firstHandler,
        },
      },
    );

    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(popSpy).not.toHaveBeenCalled();

    rerender({ onBack: secondHandler });

    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(popSpy).not.toHaveBeenCalled();

    const registeredHandler = pushSpy.mock.calls[0]?.[1] as (
      options: BackNavigationOptions,
    ) => void;
    registeredHandler({ source: 'telegram_back_button' });

    expect(firstHandler).not.toHaveBeenCalled();
    expect(secondHandler).toHaveBeenCalledWith({
      source: 'telegram_back_button',
    });
  });
});
