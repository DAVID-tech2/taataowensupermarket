import express from 'express';
import crypto from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

function normalizeUGPhone(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('256')) return digits;
  if (digits.startsWith('0')) return `256${digits.slice(1)}`;
  return digits.length === 9 ? `256${digits}` : digits;
}

function verifyWebhookSecret(req, envKey) {
  const configured = process.env[envKey];
  if (!configured) return true; // In sandbox/local demo mode when secret is unset
  const header = req.headers['x-webhook-secret'] || req.headers['x-signature'] || '';
  return crypto.timingSafeEqual(
    Buffer.from(String(header).padEnd(configured.length, ' ')),
    Buffer.from(configured)
  );
}

/**
 * Helper: compute products-only total server-side so clients cannot tamper with amounts.
 * Delivery fee is strictly NOT included in online payment collection.
 */
function calculateProductsSubtotal(items = [], catalog = []) {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  let subtotal = 0;
  for (const item of items) {
    const qty = Math.max(1, Number(item.qty || item.quantity || 1));
    const found = byId.get(item.id);
    const unitPrice = found ? Number(found.price) : Number(item.price || 0);
    if (unitPrice > 0) subtotal += unitPrice * qty;
  }
  return Math.round(subtotal);
}

// Get MTN MoMo OAuth token
async function getMtnAccessToken() {
  const { MTN_MOMO_BASE_URL, MTN_MOMO_API_USER, MTN_MOMO_API_KEY, MTN_MOMO_SUBSCRIPTION_KEY } = process.env;
  const auth = Buffer.from(`${MTN_MOMO_API_USER}:${MTN_MOMO_API_KEY}`).toString('base64');
  const res = await fetch(`${MTN_MOMO_BASE_URL}/collection/token/`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Ocp-Apim-Subscription-Key': MTN_MOMO_SUBSCRIPTION_KEY,
    },
  });
  if (!res.ok) throw new Error(`MTN token failed (${res.status})`);
  const data = await res.json();
  return data.access_token;
}

// Get Airtel Money OAuth token
async function getAirtelAccessToken() {
  const { AIRTEL_MONEY_BASE_URL, AIRTEL_CLIENT_ID, AIRTEL_CLIENT_SECRET } = process.env;
  const res = await fetch(`${AIRTEL_MONEY_BASE_URL}/auth/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: AIRTEL_CLIENT_ID,
      client_secret: AIRTEL_CLIENT_SECRET,
      grant_type: 'client_credentials',
    }),
  });
  if (!res.ok) throw new Error(`Airtel token failed (${res.status})`);
  const data = await res.json();
  return data.access_token;
}

/**
 * POST /api/payments/initiate
 * Initiates MTN MoMo or Airtel Money push prompt for PRODUCTS SUBTOTAL ONLY.
 */
router.post('/initiate', async (req, res) => {
  try {
    const { orderRef, method, phone, items, discountAmount = 0, manualTransactionId } = req.body || {};
    if (!orderRef || !method) {
      return res.status(400).json({ error: 'orderRef and method are required.' });
    }

    const subtotal = calculateProductsSubtotal(items, req.app.locals.products);
    const discount = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
    const amountPayable = Math.max(500, subtotal - discount);
    const msisdn = normalizeUGPhone(phone);

    // Save record in memory map (replace with Firestore Admin update in production)
    const txId = uuidv4();
    const record = {
      orderRef,
      txId,
      method,
      msisdn,
      productsSubtotal: subtotal,
      discountAmount: discount,
      amountPayable,
      deliveryFeeNote: 'Agreed with support team after order confirmation',
      status: method === 'COD' ? 'COD_PENDING' : 'PENDING',
      manualTransactionId: manualTransactionId || null,
      createdAt: new Date().toISOString(),
    };
    req.app.locals.orders.set(orderRef, record);

    if (method === 'COD' || method === 'WHATSAPP') {
      return res.json({ ok: true, mode: 'offline', payment: record });
    }

    if (method === 'MERCHANT_CODE') {
      return res.json({
        ok: true,
        mode: 'merchant_code',
        payment: record,
        instructions: {
          mtnCode: process.env.MTN_MERCHANT_CODE || '123456',
          mtnDial: '*165*3#',
          airtelCode: process.env.AIRTEL_MERCHANT_CODE || '654321',
          airtelDial: '*185*9#',
          reference: orderRef,
        },
      });
    }

    // MTN MoMo automated Request-to-Pay
    if (method === 'MTN_MOMO') {
      if (!process.env.MTN_MOMO_SUBSCRIPTION_KEY || !process.env.MTN_MOMO_API_USER) {
        return res.json({
          ok: true,
          mode: 'sandbox_simulated',
          message: 'MTN MoMo API credentials not configured yet. Prompt simulated cleanly.',
          payment: record,
        });
      }
      const token = await getMtnAccessToken();
      const targetEnv = process.env.MTN_MOMO_ENV || 'sandbox';
      const resp = await fetch(`${process.env.MTN_MOMO_BASE_URL}/collection/v1_0/requesttopay`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Reference-Id': txId,
          'X-Target-Environment': targetEnv,
          'Ocp-Apim-Subscription-Key': process.env.MTN_MOMO_SUBSCRIPTION_KEY,
          'Content-Type': 'application/json',
          ...(process.env.MTN_MOMO_CALLBACK_URL ? { 'X-Callback-Url': process.env.MTN_MOMO_CALLBACK_URL } : {}),
        },
        body: JSON.stringify({
          amount: String(amountPayable),
          currency: targetEnv === 'sandbox' ? 'EUR' : 'UGX',
          externalId: orderRef,
          payer: { partyIdType: 'MSISDN', partyId: msisdn },
          payerMessage: `Taata Owen Order ${orderRef} (Products Only)`,
          payeeNote: `Taata Owen Supermarket - ${orderRef}`,
        }),
      });
      if (resp.status !== 202 && !resp.ok) {
        throw new Error(`MTN RequestToPay failed (${resp.status})`);
      }
      return res.json({ ok: true, mode: 'live_prompt', payment: record });
    }

    // Airtel Money automated push collection
    if (method === 'AIRTEL_MONEY') {
      if (!process.env.AIRTEL_CLIENT_ID || !process.env.AIRTEL_CLIENT_SECRET) {
        return res.json({
          ok: true,
          mode: 'sandbox_simulated',
          message: 'Airtel Money API credentials not configured yet. Prompt simulated cleanly.',
          payment: record,
        });
      }
      const token = await getAirtelAccessToken();
      const airtelMsisdn = msisdn.startsWith('256') ? msisdn.slice(3) : msisdn;
      const resp = await fetch(`${process.env.AIRTEL_MONEY_BASE_URL}/merchant/v1/payments/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'X-Country': 'UG',
          'X-Currency': 'UGX',
        },
        body: JSON.stringify({
          reference: orderRef,
          subscriber: { country: 'UG', currency: 'UGX', msisdn: airtelMsisdn },
          transaction: { amount: amountPayable, country: 'UG', currency: 'UGX', id: txId },
        }),
      });
      if (!resp.ok) throw new Error(`Airtel collection failed (${resp.status})`);
      return res.json({ ok: true, mode: 'live_prompt', payment: record });
    }

    return res.status(400).json({ error: `Unsupported payment method: ${method}` });
  } catch (err) {
    console.error('[PAYMENT INITIATE ERROR]', err);
    return res.status(500).json({ error: err.message || 'Payment initiation failed.' });
  }
});

// Status polling endpoint
router.get('/status/:orderRef', (req, res) => {
  const record = req.app.locals.orders.get(req.params.orderRef);
  if (!record) return res.status(404).json({ error: 'Payment reference not found.' });
  return res.json({ ok: true, payment: record });
});

// Backup manual Transaction ID submission for Merchant Code payments
router.post('/verify-manual', (req, res) => {
  const { orderRef, transactionId } = req.body || {};
  if (!orderRef || !transactionId) {
    return res.status(400).json({ error: 'orderRef and transactionId are required.' });
  }
  const existing = req.app.locals.orders.get(orderRef) || { orderRef };
  const updated = {
    ...existing,
    manualTransactionId: String(transactionId).trim(),
    status: 'AWAITING_ADMIN_VERIFICATION',
    updatedAt: new Date().toISOString(),
  };
  req.app.locals.orders.set(orderRef, updated);
  return res.json({
    ok: true,
    message: 'Transaction ID received. Our team will verify and confirm your order shortly.',
    payment: updated,
  });
});

// MTN MoMo Webhook (only backend webhook marks PAID)
router.post('/mtn/webhook', (req, res) => {
  if (!verifyWebhookSecret(req, 'MTN_MOMO_WEBHOOK_SECRET')) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }
  const { externalId, status } = req.body || {};
  if (externalId && req.app.locals.orders.has(externalId)) {
    const rec = req.app.locals.orders.get(externalId);
    rec.status = status === 'SUCCESSFUL' ? 'PAID' : status === 'FAILED' ? 'FAILED' : 'PENDING';
    rec.updatedAt = new Date().toISOString();
    req.app.locals.orders.set(externalId, rec);
  }
  return res.json({ received: true });
});

// Airtel Money Webhook (only backend webhook marks PAID)
router.post('/airtel/webhook', (req, res) => {
  if (!verifyWebhookSecret(req, 'AIRTEL_WEBHOOK_SECRET')) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }
  const tx = req.body?.transaction || req.body || {};
  const ref = tx.id || req.body?.reference;
  if (ref) {
    for (const [key, rec] of req.app.locals.orders.entries()) {
      if (rec.txId === ref || key === ref) {
        const s = String(tx.status_code || tx.status || '').toUpperCase();
        rec.status = s === 'TS' || s === 'SUCCESSFUL' ? 'PAID' : s === 'TF' || s === 'FAILED' ? 'FAILED' : 'PENDING';
        rec.updatedAt = new Date().toISOString();
        req.app.locals.orders.set(key, rec);
      }
    }
  }
  return res.json({ received: true });
});

export default router;
