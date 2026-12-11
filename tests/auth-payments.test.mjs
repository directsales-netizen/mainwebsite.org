import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeInternalPath } from '../src/lib/security/safeRedirect.ts';
import { authSessionCookieNames, customerLogoutCookies } from '../src/lib/auth/logoutCookies.ts';
import { CUSTOMER_SESSION_COOKIE } from '../src/lib/customer/session.ts';
import { paymentViewFromSignals } from '../src/lib/checkout/paymentOutcome.ts';
import { isGoogleEmailVerified } from '../src/lib/auth/googleEmail.ts';
import { paidAmountMatches } from '../src/lib/checkout/paidAmount.ts';

test('redirect: same-site paths pass through', () => {
  assert.equal(safeInternalPath('/account', '/account'), '/account');
  assert.equal(safeInternalPath('/account/orders', '/account'), '/account/orders');
  assert.equal(safeInternalPath('/admin/orders?id=1', '/admin'), '/admin/orders?id=1');
  assert.equal(safeInternalPath(null, '/account'), '/account');
  assert.equal(safeInternalPath('', '/admin'), '/admin');
});

test('redirect: external and protocol-relative targets fall back', () => {
  assert.equal(safeInternalPath('https://evil.example', '/account'), '/account');
  assert.equal(safeInternalPath('http://evil.example/phish', '/admin'), '/admin');
  assert.equal(safeInternalPath('//evil.example', '/account'), '/account');
  assert.equal(safeInternalPath('/\\evil.example', '/account'), '/account');
  assert.equal(safeInternalPath('\\\\evil.example', '/account'), '/account');
  assert.equal(safeInternalPath('%2F%2Fevil.example', '/account'), '/account');
  assert.equal(safeInternalPath('https:%2F%2Fevil.example', '/account'), '/account');
  assert.equal(safeInternalPath('/account\nSet-Cookie:x', '/account'), '/account');
  assert.equal(safeInternalPath('account', '/account'), '/account');
});

test('logout: expires the app session and every Auth.js session cookie', () => {
  const names = customerLogoutCookies().map((cookie) => cookie.name);
  assert.ok(names.includes(CUSTOMER_SESSION_COOKIE));
  assert.ok(names.includes('authjs.session-token'));
  assert.ok(names.includes('__Secure-authjs.session-token'));
  for (const name of authSessionCookieNames()) assert.ok(names.includes(name));
  for (const cookie of customerLogoutCookies()) {
    assert.equal(cookie.value, '');
    assert.equal(cookie.maxAge, 0);
    assert.equal(cookie.path, '/');
    assert.equal(cookie.httpOnly, true);
  }
});

test('success page: recorded succeeded payment clears as success', () => {
  assert.equal(
    paymentViewFromSignals({ providerStatus: 'succeeded', orderRecorded: true, hadPaymentReference: true }),
    'succeeded'
  );
  assert.equal(
    paymentViewFromSignals({ providerStatus: 'paid', orderRecorded: true, hadPaymentReference: true, redirectStatus: 'failed' }),
    'succeeded'
  );
});

test('success page: succeeded provider status without an order stays pending', () => {
  assert.equal(
    paymentViewFromSignals({ providerStatus: 'succeeded', orderRecorded: false, hadPaymentReference: true, redirectStatus: 'succeeded' }),
    'pending'
  );
});

test('success page: failed, pending, and unverified redirect_status', () => {
  assert.equal(paymentViewFromSignals({ providerStatus: 'failed', redirectStatus: 'succeeded', orderRecorded: true }), 'failed');
  assert.equal(paymentViewFromSignals({ providerStatus: 'canceled' }), 'failed');
  assert.equal(paymentViewFromSignals({ providerStatus: 'processing', orderRecorded: false, hadPaymentReference: true }), 'pending');
  assert.equal(paymentViewFromSignals({ status: 'pending' }), 'pending');
  assert.equal(paymentViewFromSignals({ redirectStatus: 'succeeded' }), 'pending');
  assert.equal(paymentViewFromSignals({ redirectStatus: 'failed' }), 'failed');
  assert.equal(paymentViewFromSignals({}), 'failed');
  assert.equal(paymentViewFromSignals({ hadPaymentReference: true }), 'pending');
  assert.equal(paymentViewFromSignals({ orderRecorded: true }), 'succeeded');
});

test('google email_verified must be boolean true', () => {
  assert.equal(isGoogleEmailVerified({ email_verified: true }), true);
  assert.equal(isGoogleEmailVerified({ email_verified: false }), false);
  assert.equal(isGoogleEmailVerified({ email_verified: 'true' }), false);
  assert.equal(isGoogleEmailVerified({}), false);
  assert.equal(isGoogleEmailVerified(null), false);
});

test('captured amount must match the server cart in USD cents', () => {
  assert.equal(paidAmountMatches(1449, 144900, 'usd'), true);
  assert.equal(paidAmountMatches(1449, 1, 'usd'), false);
  assert.equal(paidAmountMatches(1449, undefined, 'usd'), false);
  assert.equal(paidAmountMatches(1449, 144900, 'eur'), false);
});
