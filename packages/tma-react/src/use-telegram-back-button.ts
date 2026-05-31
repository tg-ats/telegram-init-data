'use client';

import { useEffect, useId, useRef } from 'react';
import {
  type BackNavigationOptions,
  backButtonManager,
} from './back-button.js';

function defaultBackHandler(options: BackNavigationOptions): void {
  if (typeof window !== 'undefined' && window.history.length > 1) {
    window.history.back();
    return;
  }

  void options;
}

export function useTelegramBackButton(
  visible: boolean,
  onBack?: (options: BackNavigationOptions) => void,
): void {
  const id = useId();
  const handlerRef = useRef<(options: BackNavigationOptions) => void>(
    defaultBackHandler,
  );

  useEffect(() => {
    handlerRef.current = onBack ?? defaultBackHandler;
  }, [onBack]);

  useEffect(() => {
    const entryId = `back-button-${id}`;

    if (!visible) {
      backButtonManager.pop(entryId);
      return;
    }

    backButtonManager.push(entryId, (options) => handlerRef.current(options));

    return () => {
      backButtonManager.pop(entryId);
    };
  }, [id, visible]);
}
