/**
 * SMS Receipt Parser for Ugandan Mobile Money (MTN MoMoPay & Airtel Money Pay).
 * - Sanitizes newlines/control characters
 * - Strictly allowlists senders (MTNMoMo, AirtelMoney — case-insensitive)
 * - Derives `network` strictly from verified receipt patterns (never trusts client labels)
 * - Returns null for non-payment SMS (withdrawals, airtime, promos, balance checks)
 */

const ALLOWED_SENDERS = new Set(['mtnmomo', 'airtelmoney']);

/**
 * Normalize Ugandan phone numbers to 2567XXXXXXXX format.
 */
export function normalizeUgPhone(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (/^2567\d{8}$/.test(digits)) return digits;
  if (/^07\d{8}$/.test(digits)) return `256${digits.slice(1)}`;
  if (/^7\d{8}$/.test(digits)) return `256${digits}`;
  return digits.startsWith('256') ? digits : digits;
}

/**
 * Strip control chars and collapse whitespace/newlines.
 */
export function sanitizeSmsText(text = '') {
  return String(text || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAmount(rawAmount = '') {
  const clean = String(rawAmount).replace(/,/g, '').trim();
  const num = Number(clean);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

/**
 * Parses an incoming MacroDroid SMS payload.
 * @param {string} sender - SMS sender ID
 * @param {string} body - Raw SMS message body
 * @returns {null | {
 *   network: 'MTN' | 'AIRTEL',
 *   amount: number,
 *   senderPhone: string,
 *   rawTxnId: string,
 *   extractedRef: string | null,
 *   sanitizedBody: string,
 * }}
 */
export function parseMobileMoneySms(sender = '', body = '') {
  const cleanSender = String(sender || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  if (!ALLOWED_SENDERS.has(cleanSender)) return null;

  const text = sanitizeSmsText(body);
  if (!text) return null;

  // Reject non-payment messages immediately
  const rejectPattern = /\b(withdrawn|withdraw|airtime|bundle|balance is|pin|otp|promo|win|loan|sent to|you have sent|transfer to)\b/i;
  if (rejectPattern.test(text) && !/\byou have received\b/i.test(text)) {
    return null;
  }

  // ---- MTN MoMoPay receipt pattern ----
  // Examples:
  // "You have received UGX 25,000 from 256772123456 (JOHN DOE) on 2026-12-23 ... Financial Transaction Id: 12345678901."
  // "Y'ello! You have received 25,000 UGX from 0772123456. Financial Transaction ID: 9876543210."
  if (/financial\s+transaction\s+id/i.test(text) && /\breceived\b/i.test(text)) {
    const amountMatch =
      text.match(/received\s+(?:ugx|ush)?\s*([\d,]+(?:\.\d{1,2})?)/i) ||
      text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:ugx|ush)\s+from/i);
    const phoneMatch = text.match(/\bfrom\s+(?:\+?)((?:256|0)?7\d{8})\b/i);
    const txnMatch = text.match(/financial\s+transaction\s+id[:\s#]*([A-Za-z0-9\-]+)/i);

    const amount = amountMatch ? parseAmount(amountMatch[1]) : null;
    const rawTxnId = txnMatch ? txnMatch[1].replace(/\.+$/, '').trim() : null;
    const senderPhone = phoneMatch ? normalizeUgPhone(phoneMatch[1]) : null;

    if (!amount || !rawTxnId || !senderPhone) return null;
    // Derive network strictly from receipt pattern
    return {
      network: 'MTN',
      amount,
      senderPhone,
      rawTxnId,
      extractedRef: null,
      sanitizedBody: text,
    };
  }

  // ---- Airtel Money Pay receipt pattern ----
  // Examples:
  // "Trans ID: 12345678901. You have received UGX 45,000 from 0752123456. Ref: 48291."
  // "You have received UGX 18,500 from 256701987654 (SARAH). Txn ID: AM99887766. Reference: 12345"
  // "Transaction ID: 55667788 You have received 12,000 UGX from 0701123456."
  if (/(?:trans|txn|transaction)\s+id/i.test(text) && /\breceived\b/i.test(text)) {
    const amountMatch =
      text.match(/received\s+(?:ugx|ush)?\s*([\d,]+(?:\.\d{1,2})?)/i) ||
      text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:ugx|ush)\s+from/i);
    const phoneMatch = text.match(/\bfrom\s+(?:\+?)((?:256|0)?7\d{8})\b/i);
    const txnMatch = text.match(/(?:trans|txn|transaction)\s+id[:\s#]*([A-Za-z0-9.\-]+)/i);
    const refMatch = text.match(/\b(?:ref|reference)[:\s#]*(\d{3,10})\b/i);

    const amount = amountMatch ? parseAmount(amountMatch[1]) : null;
    const rawTxnId = txnMatch ? txnMatch[1].replace(/\.+$/, '').trim() : null;
    const senderPhone = phoneMatch ? normalizeUgPhone(phoneMatch[1]) : null;
    const extractedRef = refMatch ? refMatch[1].trim() : null;

    if (!amount || !rawTxnId || !senderPhone) return null;
    return {
      network: 'AIRTEL',
      amount,
      senderPhone,
      rawTxnId,
      extractedRef,
      sanitizedBody: text,
    };
  }

  return null;
}
