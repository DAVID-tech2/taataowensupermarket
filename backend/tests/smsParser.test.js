import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMobileMoneySms } from '../utils/smsParser.js';

test('parses valid MTN MoMoPay receipt SMS', () => {
  const res = parseMobileMoneySms(
    'MTNMoMo',
    "Y'ello! You have received UGX 25,000 from 0772123456 (JOHN DOE)\non 2026-12-23. Financial Transaction Id: 12345678901."
  );
  assert.ok(res);
  assert.equal(res.network, 'MTN');
  assert.equal(res.amount, 25000);
  assert.equal(res.senderPhone, '256772123456');
  assert.equal(res.rawTxnId, '12345678901');
  assert.equal(res.extractedRef, null);
});

test('parses valid Airtel Money Pay receipt SMS WITH Ref', () => {
  const res = parseMobileMoneySms(
    'airtelmoney',
    'Trans ID: 9988776655. You have received UGX 45,500 from 256752987654. Ref: 48291.'
  );
  assert.ok(res);
  assert.equal(res.network, 'AIRTEL');
  assert.equal(res.amount, 45500);
  assert.equal(res.senderPhone, '256752987654');
  assert.equal(res.rawTxnId, '9988776655');
  assert.equal(res.extractedRef, '48291');
});

test('parses valid Airtel Money Pay receipt SMS WITHOUT Ref', () => {
  const res = parseMobileMoneySms(
    'AirtelMoney',
    'You have received 12,000 UGX from 0701123456. Txn ID: AM11223344.'
  );
  assert.ok(res);
  assert.equal(res.network, 'AIRTEL');
  assert.equal(res.amount, 12000);
  assert.equal(res.senderPhone, '256701123456');
  assert.equal(res.rawTxnId, 'AM11223344');
  assert.equal(res.extractedRef, null);
});

test('rejects unknown sender ID', () => {
  const res = parseMobileMoneySms(
    '+256772000000',
    'You have received UGX 50,000 from 0772123456. Financial Transaction Id: 999999.'
  );
  assert.equal(res, null);
});

test('rejects non-payment SMS (airtime, withdrawal, promo)', () => {
  assert.equal(
    parseMobileMoneySms('MTNMoMo', 'You have withdrawn UGX 20,000 from Agent 12345.'),
    null
  );
  assert.equal(
    parseMobileMoneySms('AirtelMoney', 'Congratulations! Win 1,000,000 UGX promo today!'),
    null
  );
  assert.equal(
    parseMobileMoneySms('MTNMoMo', 'Your MoMo balance is UGX 120,000.'),
    null
  );
});
