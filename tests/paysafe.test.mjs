// Unit tests for the self-contained Paysafe modules.
// Run: npm test   (Node's built-in runner; Node >= 23 strips TypeScript types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyPaysafeWebhookSignature } from '../src/lib/paysafe/webhookSignature.ts';
import { evaluatePaysafePayment } from '../src/lib/paysafe/evaluatePayment.ts';
import { summarizePaysafeWebhook } from '../src/lib/paysafe/webhookEvent.ts';

const KEY = 'test-hmac-key';
const sign = (body, key = KEY) => createHmac('sha256', key).update(body, 'utf8').digest('base64');
const expected = { merchantRefNum: 'PTN-00000000-0000-0000-0000-000000000001', amount: 5000, currencyCode: 'USD' };

// --- webhook signature ---
test('signature: valid signature accepted', () => {
  const body = '{"id":"e1","status":"COMPLETED"}';
  assert.equal(verifyPaysafeWebhookSignature(body, sign(body), KEY), true);
});
test('signature: tampered body rejected', () => {
  const body = '{"id":"e1","amount":5000}';
  assert.equal(verifyPaysafeWebhookSignature(body.replace('5000', '1'), sign(body), KEY), false);
});
test('signature: wrong key, missing header, garbage, empty key rejected', () => {
  const body = '{}';
  assert.equal(verifyPaysafeWebhookSignature(body, sign(body, 'other'), KEY), false);
  assert.equal(verifyPaysafeWebhookSignature(body, null, KEY), false);
  assert.equal(verifyPaysafeWebhookSignature(body, 'not-base64!!', KEY), false);
  assert.equal(verifyPaysafeWebhookSignature(body, sign(body), ''), false);
});

// --- payment verification ---
const ok = (extra = {}) => ({ id: 'pay_1', merchantRefNum: expected.merchantRefNum, amount: 5000, currencyCode: 'USD', status: 'COMPLETED', ...extra });

test('payment: COMPLETED with matching ref/amount/currency is paid', () => {
  assert.deepEqual(evaluatePaysafePayment(201, ok(), expected), { kind: 'paid', paymentId: 'pay_1' });
});
test('payment: amount mismatch is NOT paid', () => {
  assert.equal(evaluatePaysafePayment(201, ok({ amount: 100 }), expected).kind, 'error');
});
test('payment: missing amount on COMPLETED is NOT paid', () => {
  const body = ok(); delete body.amount;
  assert.equal(evaluatePaysafePayment(201, body, expected).kind, 'error');
});
test('payment: reference mismatch is NOT paid', () => {
  assert.equal(evaluatePaysafePayment(201, ok({ merchantRefNum: 'PTN-other' }), expected).kind, 'error');
});
test('payment: currency mismatch is NOT paid', () => {
  assert.equal(evaluatePaysafePayment(201, ok({ currencyCode: 'CAD' }), expected).kind, 'error');
});
test('payment: COMPLETED without id is NOT paid', () => {
  assert.equal(evaluatePaysafePayment(201, ok({ id: undefined }), expected).kind, 'error');
});
test('payment: PENDING/PROCESSING/HELD are pending, never paid', () => {
  for (const status of ['PENDING', 'PROCESSING', 'HELD', 'RECEIVED']) {
    assert.equal(evaluatePaysafePayment(200, ok({ status }), expected).kind, 'pending', status);
  }
});
test('payment: 402 decline maps code to a customer message', () => {
  const r = evaluatePaysafePayment(402, { error: { code: '3022', message: 'x' } }, expected);
  assert.equal(r.kind, 'declined');
  assert.equal(r.code, '3022');
  assert.match(r.message, /insufficient funds/);
});
test('payment: FAILED status is declined', () => {
  assert.equal(evaluatePaysafePayment(200, ok({ status: 'FAILED' }), expected).kind, 'declined');
});
test('payment: 409/5031 duplicate is reported as duplicate, not paid', () => {
  assert.deepEqual(evaluatePaysafePayment(409, { error: { code: '5031' } }, expected), { kind: 'duplicate' });
});
test('payment: 401 bad credentials is an error, not a decline', () => {
  assert.equal(evaluatePaysafePayment(401, { error: { code: '5279' } }, expected).kind, 'error');
});
test('payment: unknown status and unreadable body are errors', () => {
  assert.equal(evaluatePaysafePayment(200, ok({ status: 'WEIRD' }), expected).kind, 'error');
  assert.equal(evaluatePaysafePayment(200, null, expected).kind, 'error');
  assert.equal(evaluatePaysafePayment(500, null, expected).kind, 'error');
});

// --- webhook event parsing ---
test('webhook: envelope PAYMENT_COMPLETED is a completed payment', () => {
  const e = summarizePaysafeWebhook({ id: 'evt1', eventType: 'PAYMENT_COMPLETED', payload: { id: 'pay_1', merchantRefNum: 'R', amount: 5000, currencyCode: 'usd', status: 'COMPLETED' } });
  assert.equal(e.kind, 'payment_completed');
  assert.equal(e.merchantRefNum, 'R');
  assert.equal(e.amount, 5000);
  assert.equal(e.currencyCode, 'USD');
  assert.equal(e.eventKey, 'evt1:PAYMENT_COMPLETED');
});
test('webhook: flat resource type PAYMENT status COMPLETED is a completed payment', () => {
  assert.equal(summarizePaysafeWebhook({ id: 'pay_1', type: 'PAYMENT', status: 'COMPLETED', merchantRefNum: 'R', amount: 1 }).kind, 'payment_completed');
});
test('webhook: PAYMENT_HANDLE completed (docs sample) is NOT a payment', () => {
  const sample = { accountId: '1', id: 'h1', merchantRefNum: 'R', amount: 5000, usage: 'SINGLE_USE', executionMode: 'SYNCHRONOUS', currencyCode: 'USD', type: 'PAYMENT_HANDLE', status: 'COMPLETED', paymentType: 'CARD' };
  assert.equal(summarizePaysafeWebhook(sample).kind, 'other');
  assert.equal(summarizePaysafeWebhook({ eventType: 'PAYMENT_HANDLE_COMPLETED', payload: sample }).kind, 'other');
});
test('webhook: PAYMENT_COMPLETED name but resource status FAILED is not completed', () => {
  assert.equal(summarizePaysafeWebhook({ eventType: 'PAYMENT_COMPLETED', payload: { id: 'p', status: 'FAILED' } }).kind, 'other');
});
test('webhook: failed and refund events classified; junk returns null', () => {
  assert.equal(summarizePaysafeWebhook({ eventType: 'PAYMENT_FAILED', payload: { id: 'p' } }).kind, 'payment_failed');
  assert.equal(summarizePaysafeWebhook({ eventType: 'REFUND_COMPLETED', payload: { id: 'r' } }).kind, 'refund_completed');
  assert.equal(summarizePaysafeWebhook({ hello: 'world' }), null);
  assert.equal(summarizePaysafeWebhook('nope'), null);
});
