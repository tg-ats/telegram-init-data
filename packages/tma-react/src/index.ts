export {
  backButtonManager,
  type BackButtonEntry,
  type BackButtonSource,
  type BackNavigationOptions,
} from './back-button.js';
export {
  deriveKeyboardViewportState,
  KeyboardViewportProvider,
  type KeyboardViewportProviderProps,
  type KeyboardViewportValue,
} from './keyboard-viewport.js';
export {
  __resetAppLifecycleForTests,
  getAppLifecycleDirection,
  subscribeAppLifecycle,
  type AppLifecycleEvent,
  type AppLifecycleListener,
} from './lifecycle.js';
export {
  resetTelegramVisibilityForTests,
  subscribeToTelegramVisibility,
  type TelegramVisibilityListener,
} from './telegram-visibility.js';
export {
  getTelegramViewportMetrics,
  getTelegramWebApp,
  getViewportHeight,
  isTelegramEnvironment,
  onTelegramEvent,
  type TelegramUser,
  type TelegramWebApp,
} from './telegram-webapp.js';
export { useTelegramBackButton } from './use-telegram-back-button.js';
