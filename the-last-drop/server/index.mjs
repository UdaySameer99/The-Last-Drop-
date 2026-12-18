import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStarsService, verifyWebhookSecret } from './telegramStars.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');

const PORT = Number(process.env.PORT || 8787);
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

const stars = createStarsService({
  botToken: BOT_TOKEN,
  webhookSecret: WEBHOOK_SECRET,
});

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    return sendJson(res, 404, {
      error: 'Frontend build (dist/) not found. Run npm run build first.',
    });
  }

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);

  // Support HTTP byte-range requests so MP4 seeking/streaming works smoothly on iOS Safari & Android
  if (ext === '.mp4' && req.headers.range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  try {
    // Health check (never leaks secrets)
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        telegramConfigured: stars.isConfigured(),
        webhookSecretConfigured: stars.hasWebhookSecret(),
      });
    }

    // Create custom-amount Telegram Stars (XTR) invoice link
    if (pathname === '/api/stars/create-invoice' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await stars.createInvoice(body?.amount);
      if (!result.ok) {
        return sendJson(res, result.status, {
          error: result.error,
          code: result.code,
        });
      }
      return sendJson(res, 200, {
        orderId: result.orderId,
        amount: result.amount,
        currency: result.currency,
        invoiceLink: result.invoiceLink,
      });
    }

    // Check backend-confirmed payment status
    if (pathname === '/api/stars/status' && req.method === 'GET') {
      const orderId = url.searchParams.get('orderId') || '';
      const result = stars.getOrderStatus(orderId);
      if (!result.ok) {
        return sendJson(res, result.status, { error: result.error });
      }
      return sendJson(res, 200, {
        orderId: result.orderId,
        status: result.paymentStatus,
        amount: result.amount,
        currency: result.currency,
        ...(result.chargeId ? { chargeId: result.chargeId } : {}),
      });
    }

    // Official Telegram Bot Webhook endpoint (secret-token verified)
    if (pathname === '/api/telegram/webhook' && req.method === 'POST') {
      const headerToken = req.headers['x-telegram-bot-api-secret-token'];
      if (!WEBHOOK_SECRET || !verifyWebhookSecret(headerToken, WEBHOOK_SECRET)) {
        return sendJson(res, 401, { error: 'Unauthorized webhook request.' });
      }
      const update = await readJsonBody(req, 512 * 1024);
      const outcome = await stars.handleWebhookUpdate(update);
      return sendJson(res, 200, { ok: true, outcome });
    }

    // Serve built frontend static files
    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStaticFile(req, res, pathname);
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('[server error]', err?.message || err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`THE LAST DROP server listening on http://localhost:${PORT}`);
  console.log(`Telegram Stars configured: ${stars.isConfigured() ? 'YES' : 'NO (set TELEGRAM_BOT_TOKEN)'}`);
});
