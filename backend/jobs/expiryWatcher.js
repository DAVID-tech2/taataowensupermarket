/**
 * Lightweight Firebase Spark-tier ($0 cost) expiry watcher.
 * Runs every 5 minutes inside Express using setInterval — no Cloud Functions needed.
 */
export function startExpiryWatcher(db, intervalMs = 5 * 60 * 1000) {
  const runSweep = async () => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    try {
      const snap = await db.collection('orders').where('paymentStatus', '==', 'pending_payment').get();
      let expiredCount = 0;
      for (const doc of snap.docs) {
        const data = doc.data();
        const expMs = data.expiresAt ? new Date(data.expiresAt).getTime() : 0;
        if (expMs > 0 && expMs <= nowMs) {
          await doc.ref.update({ paymentStatus: 'expired', updatedAt: nowIso });
          if (data.sessionToken) {
            await db.collection('payment_sessions').doc(data.sessionToken).set(
              { paymentStatus: 'expired', updatedAt: nowIso },
              { merge: true }
            );
          }
          expiredCount++;
        }
      }
      if (expiredCount > 0) {
        console.log(`[ExpiryWatcher] Marked ${expiredCount} expired pending order(s).`);
      }
    } catch (err) {
      console.warn('[ExpiryWatcher] Sweep error:', err.message);
    }
  };

  const timer = setInterval(runSweep, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}
