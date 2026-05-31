'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getTelegramViewportMetrics,
  getTelegramWebApp,
  getViewportHeight,
  onTelegramEvent,
  type TelegramWebApp,
} from './telegram-webapp.js';

interface BrowserViewportSnapshot {
  height: number;
  offsetTop: number;
  width: number;
}

export interface KeyboardViewportValue {
  keyboardInsetBottom: number;
  keyboardOpen: boolean;
  textInputActive: boolean;
  viewportHeight: number;
}

interface KeyboardViewportStateInput {
  browserViewportHeight: number;
  browserViewportOffsetTop: number;
  layoutViewportHeight: number;
  nativeViewportHeight: number;
  textInputActive: boolean;
}

const KEYBOARD_OPEN_THRESHOLD_PX = 80;
const KEYBOARD_SCROLL_RETRY_MS = 160;
const KEYBOARD_SCROLL_MARGIN_FALLBACK_PX = 24;

function getKeyboardScrollMarginPx(scrollMarginPx?: number) {
  if (typeof scrollMarginPx === 'number' && Number.isFinite(scrollMarginPx)) {
    return scrollMarginPx;
  }

  if (typeof window === 'undefined') {
    return KEYBOARD_SCROLL_MARGIN_FALLBACK_PX;
  }

  const raw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--spacing-keyboard-scroll-margin');
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : KEYBOARD_SCROLL_MARGIN_FALLBACK_PX;
}

function getBrowserViewportSnapshot(): BrowserViewportSnapshot {
  if (typeof window === 'undefined') {
    return {
      height: 0,
      offsetTop: 0,
      width: 0,
    };
  }

  return {
    height: window.visualViewport?.height ?? window.innerHeight,
    offsetTop: window.visualViewport?.offsetTop ?? 0,
    width: window.visualViewport?.width ?? window.innerWidth,
  };
}

function isTextEntryTarget(
  element: EventTarget | null,
): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  if (element.isContentEditable) {
    return true;
  }

  if (element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly;
  }

  if (!(element instanceof HTMLInputElement)) {
    return false;
  }

  if (element.disabled || element.readOnly) {
    return false;
  }

  return !new Set([
    'button',
    'checkbox',
    'color',
    'file',
    'hidden',
    'image',
    'radio',
    'range',
    'reset',
    'submit',
  ]).has(element.type);
}

function resolveKeyboardScrollContainer(
  element: HTMLElement | null,
): HTMLElement | null {
  if (!element) {
    return null;
  }

  return element.closest('[data-keyboard-scroll-container="true"]');
}

function ensureFocusedFieldVisibility(
  element: HTMLElement | null,
  scrollMarginPx?: number,
) {
  if (!element) {
    return;
  }

  const container = resolveKeyboardScrollContainer(element);
  if (!container) {
    return;
  }

  const containerRect = container.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();

  if (containerRect.height <= 0 || elementRect.height <= 0) {
    return;
  }

  const keyboardScrollMarginPx = getKeyboardScrollMarginPx(scrollMarginPx);
  const visibleTop = containerRect.top + keyboardScrollMarginPx;
  const visibleBottom = containerRect.bottom - keyboardScrollMarginPx;
  let nextScrollTop = container.scrollTop;

  if (elementRect.bottom > visibleBottom) {
    nextScrollTop += elementRect.bottom - visibleBottom;
  } else if (elementRect.top < visibleTop) {
    nextScrollTop -= visibleTop - elementRect.top;
  } else {
    return;
  }

  const clampedScrollTop = Math.max(0, nextScrollTop);
  if (typeof container.scrollTo === 'function') {
    container.scrollTo({
      top: clampedScrollTop,
    });
    return;
  }

  container.scrollTop = clampedScrollTop;
}

export function deriveKeyboardViewportState({
  browserViewportHeight,
  browserViewportOffsetTop,
  layoutViewportHeight,
  nativeViewportHeight,
  textInputActive,
}: KeyboardViewportStateInput): KeyboardViewportValue {
  const safeLayoutHeight = Math.max(0, layoutViewportHeight);
  const browserVisibleHeight = Math.max(
    0,
    browserViewportHeight + browserViewportOffsetTop,
  );
  const visibleHeightCandidates = [
    safeLayoutHeight,
    nativeViewportHeight > 0 ? nativeViewportHeight : safeLayoutHeight,
    browserVisibleHeight > 0 ? browserVisibleHeight : safeLayoutHeight,
  ];
  const visibleHeight = Math.min(...visibleHeightCandidates);
  const keyboardInsetBottom =
    textInputActive &&
    safeLayoutHeight - visibleHeight >= KEYBOARD_OPEN_THRESHOLD_PX
      ? Math.max(0, safeLayoutHeight - visibleHeight)
      : 0;
  const keyboardOpen = keyboardInsetBottom > 0;

  return {
    keyboardInsetBottom,
    keyboardOpen,
    textInputActive,
    viewportHeight: safeLayoutHeight,
  };
}

function publishKeyboardViewportState(state: KeyboardViewportValue) {
  const root = document.documentElement;
  root.style.setProperty('--app-viewport-height', `${state.viewportHeight}px`);
  root.style.setProperty(
    '--app-keyboard-inset-bottom',
    `${state.keyboardInsetBottom}px`,
  );
  root.dataset.keyboardOpen = state.keyboardOpen ? 'true' : 'false';
}

function clearPublishedKeyboardViewportState() {
  const root = document.documentElement;
  root.style.removeProperty('--app-viewport-height');
  root.style.removeProperty('--app-keyboard-inset-bottom');
  delete root.dataset.keyboardOpen;
}

export interface KeyboardViewportProviderProps {
  children: ReactNode;
  viewportHeight?: number;
  webApp?: TelegramWebApp | null;
  keyboardScrollMarginPx?: number;
}

export function KeyboardViewportProvider({
  children,
  viewportHeight: viewportHeightProp,
  webApp: webAppProp,
  keyboardScrollMarginPx,
}: KeyboardViewportProviderProps) {
  const webApp = webAppProp ?? getTelegramWebApp();
  const viewportHeight =
    viewportHeightProp ?? (webApp ? getViewportHeight(webApp) : 0);
  const lastViewportWidthRef = useRef(0);
  const focusedFieldRef = useRef<HTMLElement | null>(null);
  const [browserViewport, setBrowserViewport] =
    useState<BrowserViewportSnapshot>(() => getBrowserViewportSnapshot());
  const [layoutViewportHeight, setLayoutViewportHeight] = useState(0);
  const [textInputActive, setTextInputActive] = useState(false);
  const [nativeViewportHeight, setNativeViewportHeight] = useState(0);

  const updateNativeViewportHeight = useCallback(
    (currentWebApp: TelegramWebApp | null) => {
      const metrics = getTelegramViewportMetrics(currentWebApp);
      setNativeViewportHeight(metrics.height);
    },
    [],
  );

  useEffect(() => {
    updateNativeViewportHeight(webApp);
  }, [updateNativeViewportHeight, webApp]);

  useEffect(() => {
    const currentViewportWidth =
      browserViewport.width > 0 ? browserViewport.width : window.innerWidth;
    const observedViewportHeight = Math.max(
      viewportHeight,
      nativeViewportHeight,
      browserViewport.height + browserViewport.offsetTop,
    );

    if (observedViewportHeight <= 0) {
      return;
    }

    if (layoutViewportHeight <= 0 || lastViewportWidthRef.current <= 0) {
      lastViewportWidthRef.current = currentViewportWidth;
      setLayoutViewportHeight(observedViewportHeight);
      return;
    }

    if (currentViewportWidth !== lastViewportWidthRef.current) {
      lastViewportWidthRef.current = currentViewportWidth;
      setLayoutViewportHeight(observedViewportHeight);
      return;
    }

    if (!textInputActive && observedViewportHeight > layoutViewportHeight) {
      setLayoutViewportHeight(observedViewportHeight);
    }
  }, [
    browserViewport.height,
    browserViewport.offsetTop,
    browserViewport.width,
    layoutViewportHeight,
    nativeViewportHeight,
    textInputActive,
    viewportHeight,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleBrowserViewportChange = () => {
      setBrowserViewport(getBrowserViewportSnapshot());
    };

    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener('resize', handleBrowserViewportChange);
    visualViewport?.addEventListener('scroll', handleBrowserViewportChange);
    window.addEventListener('resize', handleBrowserViewportChange);

    return () => {
      visualViewport?.removeEventListener(
        'resize',
        handleBrowserViewportChange,
      );
      visualViewport?.removeEventListener(
        'scroll',
        handleBrowserViewportChange,
      );
      window.removeEventListener('resize', handleBrowserViewportChange);
    };
  }, []);

  useEffect(() => {
    if (!webApp) {
      return;
    }

    const handleTelegramViewportChange = () => {
      updateNativeViewportHeight(webApp);
    };

    return onTelegramEvent('viewportChanged', handleTelegramViewportChange);
  }, [updateNativeViewportHeight, webApp]);

  useEffect(() => {
    const handleFocusIn = (event: FocusEvent) => {
      if (!isTextEntryTarget(event.target)) {
        return;
      }

      focusedFieldRef.current = event.target;
      setTextInputActive(true);
      window.requestAnimationFrame(() => {
        ensureFocusedFieldVisibility(
          focusedFieldRef.current,
          keyboardScrollMarginPx,
        );
      });
    };

    const handleFocusOut = (event: FocusEvent) => {
      if (!isTextEntryTarget(event.target)) {
        return;
      }

      window.setTimeout(() => {
        const activeElement = document.activeElement;
        if (isTextEntryTarget(activeElement)) {
          focusedFieldRef.current = activeElement;
          setTextInputActive(true);
          return;
        }

        focusedFieldRef.current = null;
        setTextInputActive(false);
      }, 0);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [keyboardScrollMarginPx]);

  const state = useMemo(
    () =>
      deriveKeyboardViewportState({
        browserViewportHeight: browserViewport.height,
        browserViewportOffsetTop: browserViewport.offsetTop,
        layoutViewportHeight:
          layoutViewportHeight > 0 ? layoutViewportHeight : viewportHeight,
        nativeViewportHeight,
        textInputActive,
      }),
    [
      browserViewport.height,
      browserViewport.offsetTop,
      layoutViewportHeight,
      nativeViewportHeight,
      textInputActive,
      viewportHeight,
    ],
  );

  useEffect(() => {
    if (state.viewportHeight <= 0) {
      return;
    }

    publishKeyboardViewportState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      clearPublishedKeyboardViewportState();
    };
  }, []);

  useEffect(() => {
    if (!state.keyboardOpen || !focusedFieldRef.current) {
      return;
    }

    const field = focusedFieldRef.current;
    const frameId = window.requestAnimationFrame(() => {
      ensureFocusedFieldVisibility(field, keyboardScrollMarginPx);
    });
    const timeoutId = window.setTimeout(() => {
      if (document.activeElement === field) {
        ensureFocusedFieldVisibility(field, keyboardScrollMarginPx);
      }
    }, KEYBOARD_SCROLL_RETRY_MS);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
    };
  }, [keyboardScrollMarginPx, state.keyboardOpen]);

  return <>{children}</>;
}
