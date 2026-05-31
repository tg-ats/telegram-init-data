# telegram-init-data

Open-source toolkit for Telegram Mini App and channel developers.

Production-tested libraries extracted for the Telegram ecosystem:

| Package | Purpose |
|---------|---------|
| [`@tg-ats/telegram-init-data`](./packages/telegram-init-data) | Timing-safe HMAC validation for Telegram Mini App `initData` |
| [`@tg-ats/tma-react`](./packages/tma-react) | React utilities: keyboard viewport, back-button stack, app lifecycle |
| [`examples/channel-starter`](./examples/channel-starter) | Minimal channel Mini App scaffold (API + Vite client) |

## Why this exists

Every Telegram Mini App backend must verify `initData`. Most teams copy fragile snippets. Mobile Telegram WebViews also break keyboard layout, back-button stacking, and foreground detection in non-obvious ways. These packages solve those problems with tests and a runnable starter.

## Quick start

```bash
pnpm install
pnpm test
pnpm build
```

See [`examples/channel-starter/README.md`](./examples/channel-starter/README.md) for a full channel Mini App walkthrough.

## Packages

### `@tg-ats/telegram-init-data`

```ts
import { parseInitData, validateInitData } from '@tg-ats/telegram-init-data';

if (validateInitData(initData, process.env.BOT_TOKEN!)) {
  const session = parseInitData(initData, process.env.BOT_TOKEN!);
}
```

### `@tg-ats/tma-react`

```tsx
import {
  KeyboardViewportProvider,
  subscribeAppLifecycle,
  useTelegramBackButton,
} from '@tg-ats/tma-react';
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT — see [LICENSE](./LICENSE).

## Maintainer

[tg-ats](https://github.com/tg-ats)
