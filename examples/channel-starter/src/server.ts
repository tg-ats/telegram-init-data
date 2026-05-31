import { createServer } from 'node:http';
import { parseInitData } from '@tg-ats/telegram-init-data';

const PORT = Number(process.env.PORT ?? 8787);
const BOT_TOKEN = process.env.BOT_TOKEN;

if (!BOT_TOKEN) {
  console.error('Set BOT_TOKEN to your Telegram bot token before starting.');
  process.exit(1);
}

createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === 'POST' && req.url === '/api/session') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body) as { initData?: string };
        if (!payload.initData) {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'initData is required' }));
          return;
        }

        const session = parseInitData(payload.initData, BOT_TOKEN);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            userId: session.user.id,
            username: session.user.username ?? null,
            authDate: session.authDate,
          }),
        );
      } catch (error) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            error: error instanceof Error ? error.message : 'Unauthorized',
          }),
        );
      }
    });
    return;
  }

  res.writeHead(404, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
}).listen(PORT, () => {
  console.log(`Channel starter API listening on http://localhost:${PORT}`);
});
