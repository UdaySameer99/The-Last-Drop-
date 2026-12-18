/**
 * Helper CLI to register your Telegram bot's HTTPS webhook with secret verification.
 * Usage:
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... WEBHOOK_URL=https://yourdomain.com/api/telegram/webhook node server/set-webhook.mjs
 */

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const webhookUrl = process.env.WEBHOOK_URL;

if (!token || !secret || !webhookUrl) {
  console.error(
    'Missing required env vars. Provide TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, and WEBHOOK_URL.'
  );
  process.exit(1);
}

const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ['message', 'pre_checkout_query'],
  }),
});

const data = await res.json();
console.log(JSON.stringify(data, null, 2));
if (!data.ok) process.exit(1);
