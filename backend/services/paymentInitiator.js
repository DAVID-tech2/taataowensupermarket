/**
 * Swappable Payment Initiator & SMS Adapter Abstractions.
 * Later, swap these classes for Pesapal / Yo! Payments without changing routes.
 */

export class SmsMerchantUssdInitiator {
  constructor({ mtnMerchantCode, airtelMerchantCode }) {
    this.mtnMerchantCode = mtnMerchantCode;
    this.airtelMerchantCode = airtelMerchantCode;
  }

  getInstructions({ network, totalAmount, shortRef }) {
    if (network === 'AIRTEL') {
      const merchantCode = this.airtelMerchantCode;
      return {
        network: 'AIRTEL',
        merchantCode,
        dialCode: `*185*9*${merchantCode}*${totalAmount}#`,
        dialHref: `tel:*185*9*${merchantCode}*${totalAmount}%23`,
        reference: shortRef,
        feeNote: 'Airtel Money Pay is free of network fees.',
      };
    }
    const merchantCode = this.mtnMerchantCode;
    return {
      network: 'MTN',
      merchantCode,
      dialCode: '*165*3#',
      dialHref: 'tel:*165*3%23',
      reference: null,
      feeNote: 'Standard MTN MoMo sending tariffs apply.',
    };
  }
}

export class MacroDroidSmsAdapter {
  constructor({ parseFn, reconcileFn }) {
    this.parseFn = parseFn;
    this.reconcileFn = reconcileFn;
  }

  async processWebhook(db, { sender, message, body, text }) {
    const rawBody = message || body || text || '';
    const parsed = this.parseFn(sender, rawBody);
    if (!parsed) {
      return { accepted: false, reason: 'IGNORED_NON_PAYMENT_OR_UNKNOWN_SENDER' };
    }
    const result = await this.reconcileFn(db, parsed);
    return { accepted: true, parsed: { network: parsed.network, amount: parsed.amount, rawTxnId: parsed.rawTxnId }, result };
  }
}
