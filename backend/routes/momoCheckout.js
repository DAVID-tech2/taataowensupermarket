import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { normalizeUgPhone, parseMobileMoneySms } from '../utils/smsParser.js';
import {
  claimManualPaymentBySession,
  maskTxnId,
  reconcileIncomingPayment,
} from '../services/reconciliationService.js';
import { MacroDroidSmsAdapter, SmsMerchantUssdInitiator } from '../services/paymentInitiator.js';
import { createRequireAdmin, verifyMacroDroidWebhook } from '../middleware/auth.js';

export function createMomoCheckoutRouter({ db, firebaseAuth, seedProducts = [] }) {
  const router = express.Router();
  const requireAdmin = createRequireAdmin(firebaseAuth);
  const manualAttempts = new Map(); // sessionToken -> count (max 5 attempts)

  const initiator = new SmsMerchantUssdInitiator({
    mtnMerchantCode: process.env.MTN_MERCHANT_CODE || '123456',
    airtelMerchantCode: process.env.AIRTEL_MERCHANT_CODE || '6543210',
  });

  const smsAdapter = new MacroDroidSmsAdapter({
    parseFn: parseMobileMoneySms,
    reconcileFn: reconcileIncomingPayment,
  });

  const verifyManualLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many manual verification attempts. Please wait a few minutes.' },
  });

  const createOrderLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
  });

  async function computeServerTotal(items = []) {
    // Load live prices from Firestore if present, falling back to local seed catalog
    const seedById = new Map(seedProducts.map((p) => [p.id, p]));
    let total = 0;
    const normalizedItems = [];

    for (const item of items) {
      const qty = Math.max(1, Math.min(200, Math.round(Number(item.qty || item.quantity || 1))));
      // Zero-cost promo gift line item (Tue/Fri Large Pizza BOGO)
      if (item.id === 'promo-free-small-pizza') {
        normalizedItems.push({
          id: 'promo-free-small-pizza',
          name: 'Free Small Pizza (Tue/Fri Promo)',
          variant: 'Promo Gift',
          unitPrice: 0,
          qty,
          lineTotal: 0,
        });
        continue;
      }
      let unitPrice = 0;
      let name = item.name || 'Item';

      try {
        const snap = await db.collection('products').doc(String(item.id)).get();
        if (snap.exists && Number(snap.data().price) > 0) {
          unitPrice = Number(snap.data().price);
          name = snap.data().name || name;
        }
      } catch {}

      if (unitPrice <= 0 && seedById.has(item.id)) {
        const p = seedById.get(item.id);
        unitPrice = Number(p.price);
        name = p.name;
      }

      if (unitPrice <= 0) {
        throw new Error(`Invalid or unknown product in cart: ${item.id}`);
      }

      total += unitPrice * qty;
      normalizedItems.push({
        id: String(item.id),
        name,
        variant: item.variant || 'Standard',
        unitPrice,
        qty,
        lineTotal: unitPrice * qty,
      });
    }

    return { totalAmount: Math.round(total), normalizedItems };
  }

  // ---- MacroDroid Heartbeat (every 15 mins) ----
  router.post('/webhooks/heartbeat', verifyMacroDroidWebhook, async (_req, res) => {
    const nowIso = new Date().toISOString();
    await db.collection('system_status').doc('macrodroid').set({ lastPingAt: nowIso }, { merge: true });
    return res.json({ ok: true, lastPingAt: nowIso });
  });

  // ---- MacroDroid Incoming SMS Webhook ----
  router.post('/webhooks/sms', verifyMacroDroidWebhook, async (req, res) => {
    try {
      const { sender, message, body, text } = req.body || {};
      const outcome = await smsAdapter.processWebhook(db, { sender, message, body, text });
      return res.json({ ok: true, ...outcome });
    } catch (err) {
      console.error('[SMS WEBHOOK ERROR]', err);
      return res.status(500).json({ error: err.message || 'SMS processing error' });
    }
  });

  // ---- Create Order + Payment Session (Server-side total calculation) ----
  router.post('/orders/create', createOrderLimiter, async (req, res) => {
    try {
      const {
        customerName,
        deliveryLocation,
        network,
        payerPhone,
        items,
        kitchenNotes = '',
      } = req.body || {};

      if (!customerName || !String(customerName).trim() || String(customerName).trim().length > 100) {
        return res.status(400).json({ error: 'Customer name is required (max 100 chars).' });
      }
      if (!deliveryLocation || !String(deliveryLocation).trim() || String(deliveryLocation).trim().length > 250) {
        return res.status(400).json({ error: 'Delivery location is required (max 250 chars).' });
      }
      if (!['MTN', 'AIRTEL'].includes(String(network).toUpperCase())) {
        return res.status(400).json({ error: 'Network must be MTN or AIRTEL.' });
      }
      const normalizedPhone = normalizeUgPhone(payerPhone);
      if (!/^2567\d{8}$/.test(normalizedPhone)) {
        return res.status(400).json({ error: 'Enter a valid Ugandan phone number (e.g. 0772123456 or 0752123456).' });
      }
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Cart items cannot be empty.' });
      }

      const net = String(network).toUpperCase();
      const { totalAmount, normalizedItems } = await computeServerTotal(items);
      const ttlMinutes = Math.max(5, Number(process.env.ORDER_SESSION_TTL_MINUTES) || 30);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + ttlMinutes * 60 * 1000).toISOString();

      const orderId = `ORD-${Math.floor(1000 + crypto.randomInt(9000))}`;
      const shortRef = String(10000 + crypto.randomInt(90000)); // 5-digit numeric Airtel USSD reference
      const sessionToken = crypto.randomBytes(32).toString('hex'); // 64-char hex

      const instructions = initiator.getInstructions({ network: net, totalAmount, shortRef });

      // Private order document (Admin & Backend SDK only)
      const orderDoc = {
        orderId,
        shortRef,
        sessionToken,
        customerName: String(customerName).trim(),
        deliveryLocation: String(deliveryLocation).trim(),
        kitchenNotes: String(kitchenNotes || '').trim().slice(0, 300),
        items: normalizedItems,
        totalAmount,
        network: net,
        payerPhone: normalizedPhone,
        paymentStatus: 'pending_payment',
        fulfillmentStatus: 'unfulfilled',
        txnId: null,
        reconciliationMethod: null,
        createdAt: nowIso,
        expiresAt,
        paidAt: null,
        updatedAt: nowIso,
      };

      // Public payment session (ZERO customer PII)
      const sessionDoc = {
        sessionToken,
        orderId,
        shortRef,
        network: net,
        merchantCode: instructions.merchantCode,
        totalAmount,
        paymentStatus: 'pending_payment',
        maskedTxnId: null,
        expiresAt,
        updatedAt: nowIso,
      };

      await db.collection('orders').doc(orderId).set(orderDoc);
      await db.collection('payment_sessions').doc(sessionToken).set(sessionDoc);

      return res.status(201).json({
        ok: true,
        orderId,
        sessionToken,
        session: sessionDoc,
        instructions,
      });
    } catch (err) {
      console.error('[ORDER CREATE ERROR]', err);
      return res.status(400).json({ error: err.message || 'Could not create order.' });
    }
  });

  // ---- Public Session Read (polling fallback when Firebase client config isn't set) ----
  router.get('/sessions/:sessionToken', async (req, res) => {
    const { sessionToken } = req.params;
    if (!/^[a-f0-9]{64}$/.test(sessionToken)) {
      return res.status(400).json({ error: 'Invalid session token format.' });
    }
    const snap = await db.collection('payment_sessions').doc(sessionToken).get();
    if (!snap.exists) return res.status(404).json({ error: 'Payment session not found.' });
    const session = snap.data();

    // Lazy expiry check
    if (session.paymentStatus === 'pending_payment' && new Date(session.expiresAt).getTime() <= Date.now()) {
      const nowIso = new Date().toISOString();
      await snap.ref.set({ paymentStatus: 'expired', updatedAt: nowIso }, { merge: true });
      await db.collection('orders').doc(session.orderId).update({ paymentStatus: 'expired', updatedAt: nowIso }).catch(() => {});
      session.paymentStatus = 'expired';
      session.updatedAt = nowIso;
    }

    return res.json({ ok: true, session });
  });

  // ---- Extend Session (+30 mins if created < 3 hours ago) ----
  router.post('/sessions/:sessionToken/extend', async (req, res) => {
    const { sessionToken } = req.params;
    if (!/^[a-f0-9]{64}$/.test(sessionToken)) {
      return res.status(400).json({ error: 'Invalid session token format.' });
    }
    const sessionRef = db.collection('payment_sessions').doc(sessionToken);
    const snap = await sessionRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Payment session not found.' });
    const session = snap.data();

    const orderRef = db.collection('orders').doc(session.orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) return res.status(404).json({ error: 'Order not found.' });
    const order = orderSnap.data();

    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ error: 'Order is already paid.' });
    }

    const ageMs = Date.now() - new Date(order.createdAt).getTime();
    if (ageMs >= 3 * 60 * 60 * 1000) {
      return res.status(400).json({ error: 'Session can only be extended within 3 hours of creation.' });
    }

    const newExpiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();

    await orderRef.update({ paymentStatus: 'pending_payment', expiresAt: newExpiresAt, updatedAt: nowIso });
    await sessionRef.set({ paymentStatus: 'pending_payment', expiresAt: newExpiresAt, updatedAt: nowIso }, { merge: true });

    return res.json({ ok: true, expiresAt: newExpiresAt, paymentStatus: 'pending_payment' });
  });

  // ---- Manual Transaction ID Claim (max 5 attempts per session) ----
  router.post('/sessions/:sessionToken/verify-manual', verifyManualLimiter, async (req, res) => {
    const { sessionToken } = req.params;
    if (!/^[a-f0-9]{64}$/.test(sessionToken)) {
      return res.status(400).json({ error: 'Invalid session token format.' });
    }
    const attempts = manualAttempts.get(sessionToken) || 0;
    if (attempts >= 5) {
      return res.status(429).json({
        error: 'Maximum of 5 verification attempts reached for this session. Please contact support on WhatsApp.',
      });
    }
    manualAttempts.set(sessionToken, attempts + 1);

    const { txnId } = req.body || {};
    const result = await claimManualPaymentBySession(db, sessionToken, txnId);
    if (!result.ok) return res.status(result.status || 400).json({ error: result.error });
    return res.json(result);
  });

  // ---- Admin Dashboard Data (for Admin Orders tabs + MacroDroid Health) ----
  router.get('/admin/dashboard', requireAdmin, async (_req, res) => {
    const [ordersSnap, unmatchedSnap, statusSnap] = await Promise.all([
      db.collection('orders').get(),
      db.collection('unmatched_payments').get(),
      db.collection('system_status').doc('macrodroid').get(),
    ]);
    return res.json({
      ok: true,
      orders: ordersSnap.docs.map((d) => d.data()),
      unmatched: unmatchedSnap.docs.map((d) => d.data()),
      macrodroid: statusSnap.exists ? statusSnap.data() : { lastPingAt: null, lastSmsAt: null },
    });
  });

  // ---- Admin: Mark Order Paid ----
  router.post('/admin/orders/:orderId/mark-paid', requireAdmin, async (req, res) => {
    const { orderId } = req.params;
    const { txnId = 'MANUAL-ADMIN', note = '' } = req.body || {};
    const nowIso = new Date().toISOString();

    const orderRef = db.collection('orders').doc(orderId);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found.' });
    const order = snap.data();

    await orderRef.update({
      paymentStatus: 'paid',
      txnId: String(txnId),
      reconciliationMethod: 'ADMIN_MANUAL_OVERRIDE',
      paidAt: nowIso,
      updatedAt: nowIso,
    });
    if (order.sessionToken) {
      await db.collection('payment_sessions').doc(order.sessionToken).set(
        { paymentStatus: 'paid', maskedTxnId: maskTxnId(txnId), updatedAt: nowIso },
        { merge: true }
      );
    }
    await db.collection('admin_audit_logs').doc(`audit-${crypto.randomUUID()}`).set({
      action: 'MARK_ORDER_PAID',
      orderId,
      txnId: String(txnId),
      note: String(note),
      adminUid: req.adminUser.uid,
      adminEmail: req.adminUser.email || null,
      createdAt: nowIso,
    });

    return res.json({ ok: true, orderId, paymentStatus: 'paid' });
  });

  // ---- Admin: Update Fulfillment Status ----
  router.post('/admin/orders/:orderId/fulfillment', requireAdmin, async (req, res) => {
    const { orderId } = req.params;
    const { fulfillmentStatus } = req.body || {};
    const allowed = ['unfulfilled', 'processing', 'dispatched', 'delivered', 'cancelled'];
    if (!allowed.includes(fulfillmentStatus)) {
      return res.status(400).json({ error: `Invalid fulfillmentStatus. Allowed: ${allowed.join(', ')}` });
    }
    const nowIso = new Date().toISOString();
    const orderRef = db.collection('orders').doc(orderId);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found.' });

    await orderRef.update({ fulfillmentStatus, updatedAt: nowIso });
    await db.collection('admin_audit_logs').doc(`audit-${crypto.randomUUID()}`).set({
      action: 'UPDATE_FULFILLMENT',
      orderId,
      fulfillmentStatus,
      adminUid: req.adminUser.uid,
      adminEmail: req.adminUser.email || null,
      createdAt: nowIso,
    });

    return res.json({ ok: true, orderId, fulfillmentStatus });
  });

  // ---- Admin: Link Unmatched Receipt to Order ----
  router.post('/admin/unmatched/:networkScopedTxnId/link', requireAdmin, async (req, res) => {
    const { networkScopedTxnId } = req.params;
    const { orderId } = req.body || {};
    if (!orderId) return res.status(400).json({ error: 'orderId is required.' });
    const nowIso = new Date().toISOString();

    const unmatchedRef = db.collection('unmatched_payments').doc(networkScopedTxnId);
    const orderRef = db.collection('orders').doc(orderId);

    const [uSnap, oSnap] = await Promise.all([unmatchedRef.get(), orderRef.get()]);
    if (!uSnap.exists) return res.status(404).json({ error: 'Unmatched payment not found.' });
    if (!oSnap.exists) return res.status(404).json({ error: 'Order not found.' });

    const unmatched = uSnap.data();
    const order = oSnap.data();
    if (unmatched.resolved) return res.status(409).json({ error: 'Payment is already resolved.' });

    await orderRef.update({
      paymentStatus: 'paid',
      txnId: unmatched.rawTxnId,
      reconciliationMethod: 'ADMIN_UNMATCHED_LINK',
      paidAt: nowIso,
      updatedAt: nowIso,
    });
    if (order.sessionToken) {
      await db.collection('payment_sessions').doc(order.sessionToken).set(
        { paymentStatus: 'paid', maskedTxnId: maskTxnId(unmatched.rawTxnId), updatedAt: nowIso },
        { merge: true }
      );
    }
    await unmatchedRef.update({
      resolved: true,
      linkedOrderId: orderId,
      resolvedAt: nowIso,
      resolutionMethod: 'ADMIN_UNMATCHED_LINK',
    });
    await db.collection('admin_audit_logs').doc(`audit-${crypto.randomUUID()}`).set({
      action: 'LINK_UNMATCHED_PAYMENT',
      networkScopedTxnId,
      orderId,
      adminUid: req.adminUser.uid,
      adminEmail: req.adminUser.email || null,
      createdAt: nowIso,
    });

    return res.json({ ok: true, orderId, networkScopedTxnId, paymentStatus: 'paid' });
  });

  return router;
}
