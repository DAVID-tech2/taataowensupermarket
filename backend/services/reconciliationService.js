import { normalizeUgPhone } from '../utils/smsParser.js';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function maskTxnId(rawTxnId = '') {
  const s = String(rawTxnId || '');
  if (s.length <= 4) return s;
  return `${'*'.repeat(Math.min(6, s.length - 4))}${s.slice(-4)}`;
}

/**
 * Atomic Mobile Money SMS Reconciliation using db.runTransaction.
 *
 * Guarantees:
 * - Duplicate SMS rejected via `processed_txns/{network}_{rawTxnId}` lock
 * - Priority 1 (Airtel): shortRef == extractedRef + network == AIRTEL + totalAmount == amount (active)
 * - Priority 2 (All): payerPhone + network + totalAmount (active)
 * - Strict unambiguity: if matches.length > 1, NEVER guess — log AMBIGUOUS_MULTIPLE_ORDERS
 * - Late/expired (last 24h): mark order `late_payment_review` + log ORDER_EXPIRED
 * - No match: log NO_MATCHING_ORDER
 */
export async function reconcileIncomingPayment(db, parsed, nowMs = Date.now()) {
  const networkScopedTxnId = `${parsed.network}_${parsed.rawTxnId}`;
  const processedRef = db.collection('processed_txns').doc(networkScopedTxnId);
  const unmatchedRef = db.collection('unmatched_payments').doc(networkScopedTxnId);
  const systemStatusRef = db.collection('system_status').doc('macrodroid');
  const nowIso = new Date(nowMs).toISOString();
  const normalizedPhone = normalizeUgPhone(parsed.senderPhone);

  return db.runTransaction(async (tx) => {
    const existingLock = await tx.get(processedRef);
    if (existingLock.exists) {
      return {
        status: 'DUPLICATE_IGNORED',
        networkScopedTxnId,
      };
    }

    // Read orders collection inside transaction scope
    const ordersSnap = await db.collection('orders').get();
    const allOrders = ordersSnap.docs.map((d) => ({ id: d.id, ref: d.ref, data: d.data() }));

    const isActivePending = (o) => {
      if (o.data.paymentStatus !== 'pending_payment') return false;
      const exp = o.data.expiresAt ? new Date(o.data.expiresAt).getTime() : 0;
      return exp > nowMs;
    };

    const isExpiredWithin24h = (o) => {
      if (!['pending_payment', 'expired'].includes(o.data.paymentStatus)) return false;
      const exp = o.data.expiresAt ? new Date(o.data.expiresAt).getTime() : 0;
      return exp <= nowMs && nowMs - exp <= TWENTY_FOUR_HOURS_MS;
    };

    let matched = [];
    let method = null;

    // Priority 1: Airtel exact shortRef match
    if (parsed.network === 'AIRTEL' && parsed.extractedRef) {
      matched = allOrders.filter(
        (o) =>
          isActivePending(o) &&
          o.data.network === 'AIRTEL' &&
          String(o.data.shortRef) === String(parsed.extractedRef) &&
          Number(o.data.totalAmount) === Number(parsed.amount)
      );
      if (matched.length > 0) method = 'AIRTEL_SHORT_REF';
    }

    // Priority 2: payerPhone + network + totalAmount
    if (matched.length === 0) {
      matched = allOrders.filter(
        (o) =>
          isActivePending(o) &&
          o.data.network === parsed.network &&
          normalizeUgPhone(o.data.payerPhone) === normalizedPhone &&
          Number(o.data.totalAmount) === Number(parsed.amount)
      );
      if (matched.length > 0) method = 'PHONE_NETWORK_AMOUNT';
    }

    // Update bridge heartbeat timestamp
    tx.set(systemStatusRef, { lastSmsAt: nowIso }, { merge: true });

    // Strict unambiguity: EXACTLY 1 match -> mark PAID
    if (matched.length === 1) {
      const target = matched[0];
      const sessionRef = db.collection('payment_sessions').doc(target.data.sessionToken);
      const maskedTxnId = maskTxnId(parsed.rawTxnId);

      tx.update(target.ref, {
        paymentStatus: 'paid',
        txnId: parsed.rawTxnId,
        reconciliationMethod: method,
        paidAt: nowIso,
        updatedAt: nowIso,
      });

      tx.set(
        sessionRef,
        {
          paymentStatus: 'paid',
          maskedTxnId,
          updatedAt: nowIso,
        },
        { merge: true }
      );

      tx.set(processedRef, {
        networkScopedTxnId,
        network: parsed.network,
        rawTxnId: parsed.rawTxnId,
        amount: parsed.amount,
        senderPhone: normalizedPhone,
        extractedRef: parsed.extractedRef || null,
        orderId: target.id,
        outcome: 'MATCHED_PAID',
        reconciliationMethod: method,
        receivedAt: nowIso,
      });

      return {
        status: 'MATCHED_PAID',
        orderId: target.id,
        reconciliationMethod: method,
        networkScopedTxnId,
        maskedTxnId,
      };
    }

    // Ambiguous: > 1 active matching orders -> NEVER guess
    if (matched.length > 1) {
      const candidateOrderIds = matched.map((o) => o.id);
      tx.set(unmatchedRef, {
        networkScopedTxnId,
        network: parsed.network,
        rawTxnId: parsed.rawTxnId,
        amount: parsed.amount,
        senderPhone: normalizedPhone,
        extractedRef: parsed.extractedRef || null,
        reason: 'AMBIGUOUS_MULTIPLE_ORDERS',
        candidateOrderIds,
        rawBody: parsed.sanitizedBody,
        resolved: false,
        receivedAt: nowIso,
      });
      tx.set(processedRef, {
        networkScopedTxnId,
        network: parsed.network,
        rawTxnId: parsed.rawTxnId,
        amount: parsed.amount,
        senderPhone: normalizedPhone,
        outcome: 'AMBIGUOUS_MULTIPLE_ORDERS',
        candidateOrderIds,
        receivedAt: nowIso,
      });
      return {
        status: 'AMBIGUOUS_MULTIPLE_ORDERS',
        candidateOrderIds,
        networkScopedTxnId,
      };
    }

    // Check expired orders in last 24h (late payment)
    let lateMatches = [];
    if (parsed.network === 'AIRTEL' && parsed.extractedRef) {
      lateMatches = allOrders.filter(
        (o) =>
          isExpiredWithin24h(o) &&
          o.data.network === 'AIRTEL' &&
          String(o.data.shortRef) === String(parsed.extractedRef) &&
          Number(o.data.totalAmount) === Number(parsed.amount)
      );
    }
    if (lateMatches.length === 0) {
      lateMatches = allOrders.filter(
        (o) =>
          isExpiredWithin24h(o) &&
          o.data.network === parsed.network &&
          normalizeUgPhone(o.data.payerPhone) === normalizedPhone &&
          Number(o.data.totalAmount) === Number(parsed.amount)
      );
    }

    if (lateMatches.length >= 1) {
      const candidateOrderIds = lateMatches.map((o) => o.id);
      if (lateMatches.length === 1) {
        const target = lateMatches[0];
        const sessionRef = db.collection('payment_sessions').doc(target.data.sessionToken);
        tx.update(target.ref, {
          paymentStatus: 'late_payment_review',
          txnId: parsed.rawTxnId,
          updatedAt: nowIso,
        });
        tx.set(
          sessionRef,
          { paymentStatus: 'late_payment_review', updatedAt: nowIso },
          { merge: true }
        );
      }
      tx.set(unmatchedRef, {
        networkScopedTxnId,
        network: parsed.network,
        rawTxnId: parsed.rawTxnId,
        amount: parsed.amount,
        senderPhone: normalizedPhone,
        extractedRef: parsed.extractedRef || null,
        reason: 'ORDER_EXPIRED',
        candidateOrderIds,
        rawBody: parsed.sanitizedBody,
        resolved: false,
        receivedAt: nowIso,
      });
      tx.set(processedRef, {
        networkScopedTxnId,
        network: parsed.network,
        rawTxnId: parsed.rawTxnId,
        amount: parsed.amount,
        senderPhone: normalizedPhone,
        outcome: 'ORDER_EXPIRED',
        candidateOrderIds,
        receivedAt: nowIso,
      });
      return {
        status: 'ORDER_EXPIRED',
        candidateOrderIds,
        networkScopedTxnId,
      };
    }

    // No match at all -> unmatched queue
    tx.set(unmatchedRef, {
      networkScopedTxnId,
      network: parsed.network,
      rawTxnId: parsed.rawTxnId,
      amount: parsed.amount,
      senderPhone: normalizedPhone,
      extractedRef: parsed.extractedRef || null,
      reason: 'NO_MATCHING_ORDER',
      candidateOrderIds: [],
      rawBody: parsed.sanitizedBody,
      resolved: false,
      receivedAt: nowIso,
    });
    tx.set(processedRef, {
      networkScopedTxnId,
      network: parsed.network,
      rawTxnId: parsed.rawTxnId,
      amount: parsed.amount,
      senderPhone: normalizedPhone,
      outcome: 'NO_MATCHING_ORDER',
      receivedAt: nowIso,
    });
    return {
      status: 'NO_MATCHING_ORDER',
      networkScopedTxnId,
    };
  });
}

/**
 * Manual transaction ID claim from a customer paying from another number.
 * Claims an unresolved unmatched_payments doc where amount, network, and
 * receivedAt >= order.createdAt match.
 */
export async function claimManualPaymentBySession(db, sessionToken, rawTxnId, nowMs = Date.now()) {
  const cleanTxn = String(rawTxnId || '').trim();
  if (!cleanTxn) return { ok: false, status: 400, error: 'Transaction ID is required.' };

  const sessionRef = db.collection('payment_sessions').doc(sessionToken);
  const nowIso = new Date(nowMs).toISOString();

  return db.runTransaction(async (tx) => {
    const sessionSnap = await tx.get(sessionRef);
    if (!sessionSnap.exists) return { ok: false, status: 404, error: 'Payment session not found.' };

    const session = sessionSnap.data();
    if (session.paymentStatus === 'paid') {
      return { ok: true, status: 200, paymentStatus: 'paid', maskedTxnId: session.maskedTxnId };
    }

    const orderRef = db.collection('orders').doc(session.orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) return { ok: false, status: 404, error: 'Order not found.' };
    const order = orderSnap.data();

    const networkScopedTxnId = `${order.network}_${cleanTxn}`;
    const unmatchedRef = db.collection('unmatched_payments').doc(networkScopedTxnId);
    const unmatchedSnap = await tx.get(unmatchedRef);

    if (!unmatchedSnap.exists) {
      return {
        ok: false,
        status: 404,
        error: 'Transaction ID not found yet. Please wait 1 minute for SMS confirmation or contact support.',
      };
    }

    const unmatched = unmatchedSnap.data();
    if (unmatched.resolved) {
      return { ok: false, status: 409, error: 'This transaction ID has already been used.' };
    }
    if (unmatched.network !== order.network) {
      return { ok: false, status: 400, error: 'Payment network does not match this order.' };
    }
    if (Number(unmatched.amount) !== Number(order.totalAmount)) {
      return { ok: false, status: 400, error: `Amount mismatch. Expected UGX ${order.totalAmount}.` };
    }
    if (new Date(unmatched.receivedAt).getTime() < new Date(order.createdAt).getTime()) {
      return { ok: false, status: 400, error: 'Payment receipt predates this order.' };
    }

    const maskedTxnId = maskTxnId(cleanTxn);

    tx.update(orderRef, {
      paymentStatus: 'paid',
      txnId: cleanTxn,
      reconciliationMethod: 'MANUAL_SESSION_CLAIM',
      paidAt: nowIso,
      updatedAt: nowIso,
    });
    tx.set(sessionRef, { paymentStatus: 'paid', maskedTxnId, updatedAt: nowIso }, { merge: true });
    tx.update(unmatchedRef, {
      resolved: true,
      linkedOrderId: order.orderId,
      resolvedAt: nowIso,
      resolutionMethod: 'MANUAL_SESSION_CLAIM',
    });

    return {
      ok: true,
      status: 200,
      paymentStatus: 'paid',
      orderId: order.orderId,
      maskedTxnId,
    };
  });
}
