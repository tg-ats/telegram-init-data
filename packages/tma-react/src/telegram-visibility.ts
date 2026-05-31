import { init, on } from '@tma.js/sdk';

export type TelegramVisibilityListener = (isVisible: boolean) => void;

let sdkInitialized = false;

export function resetTelegramVisibilityForTests(): void {
  sdkInitialized = false;
}

function ensureSdkInitialized(): boolean {
  if (sdkInitialized) return true;
  if (typeof window === 'undefined') return false;

  try {
    init();
    sdkInitialized = true;
    return true;
  } catch (error) {
    console.warn(
      'Telegram visibility subscription disabled: SDK init failed.',
      error,
    );
    return false;
  }
}

export function subscribeToTelegramVisibility(
  listener: TelegramVisibilityListener,
): (() => void) | null {
  if (!ensureSdkInitialized()) return null;

  const unbind = on('visibility_changed', (payload) => {
    listener(payload.is_visible);
  });

  return () => {
    unbind();
  };
}
