export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: TelegramUser;
    auth_date: number;
    hash: string;
    start_param?: string;
  };
  viewportHeight: number;
  viewportStableHeight: number;
  ready: () => void;
  expand: () => void;
  onEvent: (eventType: string, callback: () => void) => void;
  offEvent: (eventType: string, callback: () => void) => void;
  BackButton: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function isTelegramEnvironment(): boolean {
  const tg = getTelegramWebApp();
  return Boolean(tg?.initData);
}

export function onTelegramEvent(
  event: string,
  callback: () => void,
): () => void {
  const tg = getTelegramWebApp();

  if (tg) {
    tg.onEvent(event, callback);
    return () => tg.offEvent(event, callback);
  }

  return () => {};
}

export function getTelegramViewportMetrics(tg?: TelegramWebApp | null): {
  height: number;
  stableHeight: number;
} {
  const webApp = tg ?? getTelegramWebApp();
  const stableHeight = webApp?.viewportStableHeight ?? window.innerHeight;

  return {
    height:
      webApp?.viewportHeight ??
      (typeof window.visualViewport?.height === 'number'
        ? window.visualViewport.height + (window.visualViewport?.offsetTop ?? 0)
        : window.innerHeight),
    stableHeight,
  };
}

export function getViewportHeight(tg?: TelegramWebApp | null): number {
  return getTelegramViewportMetrics(tg).stableHeight;
}
