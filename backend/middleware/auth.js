import crypto from 'node:crypto';

/**
 * Verifies MacroDroid incoming webhook requests via `x-webhook-secret` header.
 */
export function verifyMacroDroidWebhook(req, res, next) {
  const configured = process.env.WEBHOOK_SECRET_KEY || '';
  if (!configured) {
    return res.status(503).json({ error: 'WEBHOOK_SECRET_KEY is not configured on the server.' });
  }
  const provided = String(req.headers['x-webhook-secret'] || '');
  const a = Buffer.from(provided.padEnd(configured.length, '\0'));
  const b = Buffer.from(configured.padEnd(provided.length, '\0'));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b) || provided.length !== configured.length) {
    return res.status(401).json({ error: 'Invalid webhook secret.' });
  }
  return next();
}

/**
 * Verifies Firebase ID Token and requires custom claim `admin: true`.
 */
export function createRequireAdmin(firebaseAuth) {
  return async (req, res, next) => {
    const header = String(req.headers.authorization || '');
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing Bearer token.' });
    }
    const token = header.slice(7).trim();

    if (!firebaseAuth) {
      return res.status(503).json({
        error: 'Firebase Admin Auth is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON on the server.',
      });
    }

    try {
      const decoded = await firebaseAuth.verifyIdToken(token);
      if (decoded.admin !== true) {
        return res.status(403).json({ error: 'Admin privileges required.' });
      }
      req.adminUser = decoded;
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
    }
  };
}
