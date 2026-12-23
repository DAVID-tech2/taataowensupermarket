import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createInMemoryFirestore } from '../lib/firebaseAdmin.js';
import {
  claimManualPaymentBySession,
  reconcileIncomingPayment,
} from '../services/reconciliationService.js';

async function seedOrder(db, overrides = {}) {
  const now = overrides.nowMs || Date.now();
  const orderId = overrides.orderId || `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
  const sessionToken = overrides.sessionToken || crypto.randomBytes(32).toString('hex');
  const order = {
    orderId,
    shortRef: overrides.shortRef || '48291',
    sessionToken,
    customerName: 'Sarah',
    deliveryLocation: 'Seeta',
    items: [],
    totalAmount: overrides.totalAmount ?? 25000,
    network: overrides.network || 'MTN',
    payerPhone: overrides.payerPhone || '256772123456',
    paymentStatus: overrides.paymentStatus || 'pending_payment',
    fulfillmentStatus: 'unfulfilled',
    txnId: null,
    createdAt: new Date(now - 5 * 60 * 1000).toISOString(),
    expiresAt: new Date(overrides.expiresAtMs ?? now + 25 * 60 * 1000).toISOString(),
  };
  await db.collection('orders').doc(orderId).set(order);
  await db.collection('payment_sessions').doc(sessionToken).set({
    sessionToken,
    orderId,
    shortRef: order.shortRef,
    network: order.network,
    merchantCode: '123456',
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    maskedTxnId: null,
    expiresAt: order.expiresAt,
  });
  return { orderId, sessionToken, order };
}

test('matches single MTN order by phone + network + amount and rejects duplicate SMS', async () => {
  const db = createInMemoryFirestore();
  const now = Date.now();
  const { orderId, sessionToken } = await seedOrder(db, { nowMs: now, network: 'MTN', totalAmount: 25000 });

  const parsed = { network: 'MTN', amount: 25000, senderPhone: '256772123456', rawTxnId: 'TXN1001', extractedRef: null, sanitizedBody: 'ok' };
  const first = await reconcileIncomingPayment(db, parsed, now);
  assert.equal(first.status, 'MATCHED_PAID');
  assert.equal(first.orderId, orderId);

  const sessionSnap = await db.collection('payment_sessions').doc(sessionToken).get();
  assert.equal(sessionSnap.data().paymentStatus, 'paid');
  assert.ok(sessionSnap.data().maskedTxnId.endsWith('1001'));

  const dup = await reconcileIncomingPayment(db, parsed, now);
  assert.equal(dup.status, 'DUPLICATE_IGNORED');
});

test('Priority 1: matches Airtel order by exact shortRef even if paid from another number', async () => {
  const db = createInMemoryFirestore();
  const now = Date.now();
  const { orderId } = await seedOrder(db, {
    nowMs: now,
    network: 'AIRTEL',
    shortRef: '77441',
    payerPhone: '256752111111',
    totalAmount: 45000,
  });

  const res = await reconcileIncomingPayment(
    db,
    { network: 'AIRTEL', amount: 45000, senderPhone: '256701999999', rawTxnId: 'AM9001', extractedRef: '77441', sanitizedBody: 'ok' },
    now
  );
  assert.equal(res.status, 'MATCHED_PAID');
  assert.equal(res.reconciliationMethod, 'AIRTEL_SHORT_REF');
  assert.equal(res.orderId, orderId);
});

test('ambiguous multi-order collision does NOT guess — logs AMBIGUOUS_MULTIPLE_ORDERS', async () => {
  const db = createInMemoryFirestore();
  const now = Date.now();
  await seedOrder(db, { orderId: 'ORD-1001', nowMs: now, network: 'MTN', payerPhone: '256772123456', totalAmount: 30000 });
  await seedOrder(db, { orderId: 'ORD-1002', nowMs: now, network: 'MTN', payerPhone: '256772123456', totalAmount: 30000 });

  const res = await reconcileIncomingPayment(
    db,
    { network: 'MTN', amount: 30000, senderPhone: '256772123456', rawTxnId: 'TXNAMB', extractedRef: null, sanitizedBody: 'ok' },
    now
  );
  assert.equal(res.status, 'AMBIGUOUS_MULTIPLE_ORDERS');
  assert.equal(res.candidateOrderIds.length, 2);

  const uSnap = await db.collection('unmatched_payments').doc('MTN_TXNAMB').get();
  assert.equal(uSnap.exists, true);
  assert.equal(uSnap.data().reason, 'AMBIGUOUS_MULTIPLE_ORDERS');
});

test('expired order paid within 24h becomes late_payment_review', async () => {
  const db = createInMemoryFirestore();
  const now = Date.now();
  const { orderId } = await seedOrder(db, {
    orderId: 'ORD-EXP1',
    nowMs: now - 60 * 60 * 1000,
    expiresAtMs: now - 10 * 60 * 1000,
    paymentStatus: 'expired',
    network: 'MTN',
    payerPhone: '256772555555',
    totalAmount: 18000,
  });

  const res = await reconcileIncomingPayment(
    db,
    { network: 'MTN', amount: 18000, senderPhone: '256772555555', rawTxnId: 'TXNLATE', extractedRef: null, sanitizedBody: 'ok' },
    now
  );
  assert.equal(res.status, 'ORDER_EXPIRED');

  const oSnap = await db.collection('orders').doc(orderId).get();
  assert.equal(oSnap.data().paymentStatus, 'late_payment_review');
});

test('manual sessionToken claim links unresolved unmatched payment', async () => {
  const db = createInMemoryFirestore();
  const now = Date.now();
  const { orderId, sessionToken } = await seedOrder(db, {
    orderId: 'ORD-MAN1',
    nowMs: now,
    network: 'MTN',
    payerPhone: '256772111222',
    totalAmount: 22000,
  });

  // Payment arrived from a friend's number -> NO_MATCHING_ORDER
  const first = await reconcileIncomingPayment(
    db,
    { network: 'MTN', amount: 22000, senderPhone: '256782999888', rawTxnId: 'TXNFRIEND', extractedRef: null, sanitizedBody: 'ok' },
    now
  );
  assert.equal(first.status, 'NO_MATCHING_ORDER');

  const claim = await claimManualPaymentBySession(db, sessionToken, 'TXNFRIEND', now + 1000);
  assert.equal(claim.ok, true);
  assert.equal(claim.paymentStatus, 'paid');
  assert.equal(claim.orderId, orderId);

  const uSnap = await db.collection('unmatched_payments').doc('MTN_TXNFRIEND').get();
  assert.equal(uSnap.data().resolved, true);
});
