# Channel Mini App Starter

Minimal Telegram channel Mini App scaffold using the libraries in this monorepo.

## What you get

- `@tg-ats/telegram-init-data` on the API for HMAC validation
- `@tg-ats/tma-react` on the client for keyboard viewport + lifecycle
- A single `/api/session` endpoint that turns Telegram `initData` into a trusted user id

## Run locally

```bash
# from repo root
pnpm install

# terminal 1 — API (requires a bot token)
BOT_TOKEN=123456:ABC-DEF pnpm --filter @tg-ats/channel-starter dev:api

# terminal 2 — web dev server
pnpm --filter @tg-ats/channel-starter dev:web
```

Open the Vite URL through your Telegram bot Mini App settings to exercise real `initData`.

## Wire to your channel

1. Create a bot with [@BotFather](https://t.me/BotFather)
2. Set a Mini App URL pointing at your deployed web bundle
3. Deploy the API with `BOT_TOKEN` set in the environment
4. Replace the starter UI with your channel feed, moderation tools, or submission flow

This example intentionally stays small. It demonstrates authentication and TMA UX primitives without shipping product-specific ranking, moderation, or media pipelines.
