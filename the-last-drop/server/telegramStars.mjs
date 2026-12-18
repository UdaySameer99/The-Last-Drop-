import crypto from 'node:crypto';

export const MIN_STARS = 1;
export const MAX_STARS = 100000;

/**
 * Strictly validates a custom Telegram Stars amount.
 * Must be a positive safe whole integer within [MIN_STARS, MAX_STARS].
 * Never silently modifies, rounds, or clamps the user's input.
 */
export function validateStarsAmount(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || !Number.isSafeInteger(raw)) {
      return {
        valid: false,
        error: 'Amount must be a positive whole number of Stars.',
      };
    }
    if (raw < MIN_STARS) {
      return {
        valid: false,
        error: `Minimum contribution is ${MIN_STARS} Star.`,
      };
    }
    if (raw > MAX_STARS) {
      return {
        valid: false,
        error: `Maximum amount per invoice is ${MAX_STARS.toLocaleString()} Stars.`,
      };
    }
    return { valid: true, amount: raw };
  }

  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    return validateStarsAmount(Number(raw.trim()));
  }

  return {
    valid: false,
    error: 'Amount must be a positive whole number of Stars.',
  };
}

/**
 * Constant-time comparison for Telegram's X-Telegram-Bot-Api-Secret-Token header.
 */
export function verifyWebhookSecret(providedHeader, expectedSecret) {
  if (!expectedSecret || typeof providedHeader !== 'string') return false;
  const a = Buffer.from(providedHeader);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Creates a self-contained Telegram Stars payment service.
 * Uses in-memory Maps with idempotent charge deduplication.
 * For multi-instance horizontal scaling, swap these two Maps for Redis/KV/SQLite.
 */
export function createStarsService({
  botToken = '',
  webhookSecret = '',
  fetchImpl = globalThis.fetch,
} = {}) {
  /** @type {Map<string, { orderId: string, expectedAmount: number, status: 'pending' | 'paid' | 'failed', createdAt: string, chargeId?: string, confirmedAt?: string }>} */
  const orders = new Map();
  /** @type {Set<string>} */
  const processedChargeIds = new Set();

  const isConfigured = () => Boolean(botToken && botToken.trim().length > 10);

  async function callTelegram(method, body) {
    const url = `https://api.telegram.org/bot${botToken}/${method}`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      const desc = json.description || `Telegram API ${method} failed (${res.status})`;
      const err = new Error(desc);
      err.status = 502;
      throw err;
    }
    return json.result;
  }

  async function createInvoice(rawAmount) {
    const check = validateStarsAmount(rawAmount);
    if (!check.valid) {
      return { ok: false, status: 400, code: 'INVALID_AMOUNT', error: check.error };
    }

    if (!isConfigured()) {
      return {
        ok: false,
        status: 503,
        code: 'NOT_CONFIGURED',
        error:
          'Telegram Stars payments are not connected yet. Set TELEGRAM_BOT_TOKEN on the server to create real invoices.',
      };
    }

    const orderId = crypto.randomBytes(12).toString('hex');
    const amount = check.amount;

    // Never include private writing or unnecessary personal data in payment payload.
    const payload = JSON.stringify({ orderId, expectedAmount: amount });

    const invoiceLink = await callTelegram('createInvoiceLink', {
      title: 'Support THE LAST DROP',
      description: `Optional ${amount} Telegram ${amount === 1 ? 'Star' : 'Stars'} contribution to keep THE LAST DROP free.`,
      payload,
      provider_token: '', // Required empty string for digital goods / Telegram Stars (XTR)
      currency: 'XTR',
      prices: [{ label: 'Support', amount }], // Telegram XTR requires exactly 1 LabeledPrice
    });

    orders.set(orderId, {
      orderId,
      expectedAmount: amount,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    return {
      ok: true,
      status: 200,
      orderId,
      amount,
      currency: 'XTR',
      invoiceLink,
    };
  }

  function getOrderStatus(orderId) {
    if (!orderId || typeof orderId !== 'string') {
      return { ok: false, status: 400, error: 'Missing orderId' };
    }
    const order = orders.get(orderId);
    if (!order) {
      return { ok: false, status: 404, error: 'Order not found' };
    }
    return {
      ok: true,
      status: 200,
      orderId: order.orderId,
      paymentStatus: order.status,
      amount: order.expectedAmount,
      currency: 'XTR',
      ...(order.chargeId ? { chargeId: order.chargeId } : {}),
    };
  }

  async function handleWebhookUpdate(update) {
    if (!update || typeof update !== 'object') {
      return { handled: false, reason: 'invalid_update' };
    }

    // 1. Pre-checkout validation (must reply within 10 seconds)
    if (update.pre_checkout_query) {
      const q = update.pre_checkout_query;
      let parsed = null;
      try {
        parsed = JSON.parse(q.invoice_payload);
      } catch {
        parsed = null;
      }

      const order = parsed?.orderId ? orders.get(parsed.orderId) : null;
      const valid =
        q.currency === 'XTR' &&
        order &&
        order.status === 'pending' &&
        Number.isInteger(q.total_amount) &&
        q.total_amount === order.expectedAmount;

      if (isConfigured()) {
        await callTelegram('answerPreCheckoutQuery', {
          pre_checkout_query_id: q.id,
          ok: Boolean(valid),
          ...(valid ? {} : { error_message: 'Invalid or expired Stars invoice. Please try again.' }),
        });
      }

      return { handled: true, type: 'pre_checkout_query', approved: Boolean(valid) };
    }

    // 2. Confirmed payment (authoritative source of truth, idempotent by charge ID)
    if (update.message?.successful_payment) {
      const payment = update.message.successful_payment;
      const chargeId = payment.telegram_payment_charge_id;

      if (!chargeId) {
        return { handled: false, reason: 'missing_charge_id' };
      }

      // Idempotent guard: safely ignore duplicate webhook deliveries
      if (processedChargeIds.has(chargeId)) {
        return { handled: true, type: 'successful_payment', duplicate: true, chargeId };
      }

      let parsed = null;
      try {
        parsed = JSON.parse(payment.invoice_payload);
      } catch {
        parsed = null;
      }

      const order = parsed?.orderId ? orders.get(parsed.orderId) : null;
      const matches =
        payment.currency === 'XTR' &&
        order &&
        Number.isInteger(payment.total_amount) &&
        payment.total_amount === order.expectedAmount;

      if (!matches) {
        return { handled: false, reason: 'payload_or_amount_mismatch', chargeId };
      }

      processedChargeIds.add(chargeId);
      order.status = 'paid';
      order.chargeId = chargeId;
      order.confirmedAt = new Date().toISOString();

      // Thank the supporter inside Telegram chat with receipt ID
      const chatId = update.message.chat?.id;
      if (isConfigured() && chatId) {
        await callTelegram('sendMessage', {
          chat_id: chatId,
          text:
            `Thank you for keeping THE LAST DROP alive.\n\n` +
            `Confirmed: ${payment.total_amount} Telegram ${payment.total_amount === 1 ? 'Star' : 'Stars'} (XTR)\n` +
            `Receipt ID: ${chargeId}`,
        }).catch(() => {});
      }

      return {
        handled: true,
        type: 'successful_payment',
        duplicate: false,
        orderId: order.orderId,
        amount: order.expectedAmount,
        chargeId,
      };
    }

    // 3. Recommended /paysupport command for Stars bots
    if (update.message?.text?.startsWith('/paysupport')) {
      const chatId = update.message.chat?.id;
      if (isConfigured() && chatId) {
        await callTelegram('sendMessage', {
          chat_id: chatId,
          text:
            'Thank you for supporting THE LAST DROP. All contributions are voluntary and processed strictly through Telegram Stars (XTR). If you need assistance with a payment, please include your Receipt ID from Telegram.',
        }).catch(() => {});
      }
      return { handled: true, type: 'paysupport' };
    }

    return { handled: false, reason: 'unhandled_event' };
  }

  return {
    isConfigured,
    hasWebhookSecret: () => Boolean(webhookSecret && webhookSecret.trim().length > 0),
    createInvoice,
    getOrderStatus,
    handleWebhookUpdate,
    // Read-only helper for tests
    _debugCounts: () => ({ orders: orders.size, confirmedCharges: processedChargeIds.size }),
  };
}
