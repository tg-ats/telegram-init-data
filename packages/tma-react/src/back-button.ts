import { getTelegramWebApp } from './telegram-webapp.js';

export interface BackButtonEntry {
  id: string;
  handler: (options: BackNavigationOptions) => void;
}

export type BackButtonSource = 'gesture' | 'telegram_back_button';

export interface BackNavigationOptions {
  source?: BackButtonSource;
  animated?: boolean;
}

class BackButtonManager {
  private stack: BackButtonEntry[] = [];

  private readonly handleClick = () => {
    this.invokeTop({ source: 'telegram_back_button' });
  };

  push(id: string, handler: (options: BackNavigationOptions) => void): void {
    this.stack = this.stack.filter((entry) => entry.id !== id);
    this.stack.push({ id, handler });
    this.sync();
  }

  pop(id: string): void {
    this.stack = this.stack.filter((entry) => entry.id !== id);
    this.sync();
  }

  hasEntries(): boolean {
    return this.stack.length > 0;
  }

  invokeTop(options: BackNavigationOptions): void {
    this.stack.at(-1)?.handler(options);
  }

  private sync(): void {
    const tg = getTelegramWebApp();
    if (!tg) return;

    tg.BackButton.offClick(this.handleClick);

    if (this.stack.length === 0) {
      tg.BackButton.hide();
      return;
    }

    tg.BackButton.onClick(this.handleClick);
    tg.BackButton.show();
  }
}

export const backButtonManager = new BackButtonManager();
