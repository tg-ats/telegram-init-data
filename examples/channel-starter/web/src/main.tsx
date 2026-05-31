import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  getTelegramWebApp,
  KeyboardViewportProvider,
  subscribeAppLifecycle,
  useTelegramBackButton,
} from '@tg-ats/tma-react';

function App() {
  const [status, setStatus] = useState('Waiting for Telegram initData…');
  const [visible, setVisible] = useState('foreground');
  useTelegramBackButton(false);

  useEffect(() => {
    const tg = getTelegramWebApp();
    tg?.ready();
    tg?.expand();

    return subscribeAppLifecycle((event) => {
      if (event.kind === 'app-foreground' || event.kind === 'app-background') {
        setVisible(event.kind.replace('app-', ''));
      }
    });
  }, []);

  useEffect(() => {
    const initData = getTelegramWebApp()?.initData;
    if (!initData) {
      setStatus('Open this page inside Telegram to authenticate.');
      return;
    }

    void fetch('/api/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ initData }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as {
          userId?: number;
          error?: string;
        };
        if (!response.ok) {
          throw new Error(payload.error ?? 'Session request failed');
        }
        setStatus(`Authenticated as user ${payload.userId}`);
      })
      .catch((error: unknown) => {
        setStatus(error instanceof Error ? error.message : 'Request failed');
      });
  }, []);

  return (
    <main
      data-keyboard-scroll-container="true"
      style={{
        fontFamily: 'system-ui, sans-serif',
        padding: '24px',
        minHeight: '100dvh',
        boxSizing: 'border-box',
      }}
    >
      <h1>Channel Mini App Starter</h1>
      <p>{status}</p>
      <p>Lifecycle: {visible}</p>
      <label htmlFor="note">Try focusing this field on mobile Telegram</label>
      <textarea
        id="note"
        rows={4}
        style={{ display: 'block', width: '100%', marginTop: '12px' }}
      />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <KeyboardViewportProvider>
      <App />
    </KeyboardViewportProvider>
  </StrictMode>,
);
