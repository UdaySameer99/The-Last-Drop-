import assert from 'node:assert/strict';
import {
  createStarsService,
  validateStarsAmount,
  verifyWebhookSecret,
} from './telegramStars.mjs';

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`PASS: ${name}`);
  passed++;
}

// 1. Custom amount validation tests
await test('accepts positive whole integers including 1, 7, 137, 100000', () => {
  assert.deepEqual(validateStarsAmount(1), { valid: true, amount: 1 });
  assert.deepEqual(validateStarsAmount(7), { valid: true, amount: 7 });
  assert.deepEqual(validateStarsAmount('137'), { valid: true, amount: 137 });
  assert.deepEqual(validateStarsAmount(100000), { valid: true, amount: 100000 });
});

await test('rejects zero, negative, decimals, symbols, empty, and over-limit', () => {
  for (const bad of [0, -1, -50, 12.5, '12.5', '', ' ', 'abc', '10$', 100001, null, undefined]) {
    const r = validateStarsAmount(bad);
    assert.equal(r.valid, false, `Expected ${String(bad)} to be invalid`);
  }
});

// 2. Webhook secret verification
await test('timing-safe webhook secret check succeeds only on exact match', () => {
  assert.equal(verifyWebhookSecret('my-secret-123', 'my-secret-123'), true);
  assert.equal(verifyWebhookSecret('my-secret-124', 'my-secret-123'), false);
  assert.equal(verifyWebhookSecret('', 'my-secret-123'), false);
  assert.equal(verifyWebhookSecret('my-secret-123', ''), false);
});

// 3. Unconfigured backend returns 503 honestly
await test('unconfigured service rejects invoice creation without faking success', async () => {
  const svc = createStarsService({ botToken: '', webhookSecret: 'sec' });
  const r = await svc.createInvoice(33);
  assert.equal(r.ok, false);
  assert.equal(r.status, 503);
  assert.equal(r.code, 'NOT_CONFIGURED');
});

// 4. Full mocked XTR invoice → pre_checkout_query → successful_payment → duplicate idempotency flow
await test('creates XTR invoice, validates pre_checkout, confirms payment, and deduplicates retries', async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => {
    const method = url.split('/').pop();
    const body = JSON.parse(opts.body);
    calls.push({ method, body });
    if (method === 'createInvoiceLink') {
      return {
        ok: true,
        json: async () => ({ ok: true, result: 'https://t.me/$mock_invoice_link' }),
      };
    }
    return {
      ok: true,
      json: async () => ({ ok: true, result: true }),
    };
  };

  const svc = createStarsService({
    botToken: '123456:TEST_TOKEN_VALUE_HERE',
    webhookSecret: 'test-webhook-secret',
    fetchImpl: fakeFetch,
  });

  // Create invoice for exact custom amount 73
  const inv = await svc.createInvoice(73);
  assert.equal(inv.ok, true);
  assert.equal(inv.amount, 73);
  assert.equal(inv.currency, 'XTR');
  assert.equal(inv.invoiceLink, 'https://t.me/$mock_invoice_link');

  // Verify Telegram API received empty provider_token, XTR currency, single LabeledPrice with exact 73
  const createCall = calls.find((c) => c.method === 'createInvoiceLink');
  assert.equal(createCall.body.provider_token, '');
  assert.equal(createCall.body.currency, 'XTR');
  assert.deepEqual(createCall.body.prices, [{ label: 'Support', amount: 73 }]);

  // Confirm status starts pending
  assert.equal(svc.getOrderStatus(inv.orderId).paymentStatus, 'pending');

  // Pre-checkout with matching amount approves
  const preOk = await svc.handleWebhookUpdate({
    pre_checkout_query: {
      id: 'pcq_1',
      currency: 'XTR',
      total_amount: 73,
      invoice_payload: createCall.body.payload,
    },
  });
  assert.equal(preOk.approved, true);

  // Pre-checkout with tampered amount rejects
  const preBad = await svc.handleWebhookUpdate({
    pre_checkout_query: {
      id: 'pcq_2',
      currency: 'XTR',
      total_amount: 1,
      invoice_payload: createCall.body.payload,
    },
  });
  assert.equal(preBad.approved, false);

  // Authoritative successful_payment webhook confirms order
  const pay1 = await svc.handleWebhookUpdate({
    message: {
      chat: { id: 999 },
      successful_payment: {
        currency: 'XTR',
        total_amount: 73,
        invoice_payload: createCall.body.payload,
        telegram_payment_charge_id: 'tg_charge_abc123',
      },
    },
  });
  assert.equal(pay1.duplicate, false);
  assert.equal(pay1.chargeId, 'tg_charge_abc123');

  const statusAfter = svc.getOrderStatus(inv.orderId);
  assert.equal(statusAfter.paymentStatus, 'paid');
  assert.equal(statusAfter.chargeId, 'tg_charge_abc123');

  // Duplicate webhook update is safely ignored (idempotent)
  const payDup = await svc.handleWebhookUpdate({
    message: {
      chat: { id: 999 },
      successful_payment: {
        currency: 'XTR',
        total_amount: 73,
        invoice_payload: createCall.body.payload,
        telegram_payment_charge_id: 'tg_charge_abc123',
      },
    },
  });
  assert.equal(payDup.duplicate, true);
  assert.equal(svc._debugCounts().confirmedCharges, 1);
});

console.log(`\nALL ${passed} TELEGRAM STARS TESTS PASSED.`);
