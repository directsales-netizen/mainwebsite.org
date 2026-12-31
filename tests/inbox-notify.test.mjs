import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_NOTIFY_EMAIL,
  adminInboxUrl,
  buildInboxNotification,
  notifyRecipient,
  sendInboxNotification,
} from '../src/lib/email/inboxNotify.ts';

test('NOTIFY_EMAIL defaults to the procurement inbox', () => {
  assert.equal(notifyRecipient(undefined), DEFAULT_NOTIFY_EMAIL);
  assert.equal(notifyRecipient(''), DEFAULT_NOTIFY_EMAIL);
  assert.equal(notifyRecipient(' Owner@Example.test '), 'owner@example.test');
});

test('quote notification subject, fields, and admin inbox link', () => {
  const message = buildInboxNotification({
    kind: 'quote',
    name: 'Alex Rivera',
    origin: 'https://preview.example.test',
    adminPath: '/admin/quote-requests',
    fields: [
      { label: 'Name', value: 'Alex Rivera' },
      { label: 'Email', value: 'alex@example.com' },
      { label: 'Supply list', value: '<script>alert(1)</script>' },
    ],
  });

  assert.equal(message.subject, 'New quote request — Alex Rivera');
  assert.equal(message.to, DEFAULT_NOTIFY_EMAIL);
  assert.match(message.html, /alex@example.com/);
  assert.match(message.html, /https:\/\/preview\.example\.test\/admin\/quote-requests/);
  assert.match(message.text, /Open this item in the admin inbox/);
  assert.doesNotMatch(message.html, /<script>/);
  assert.match(message.html, /&lt;script&gt;/);
});

test('contact, sign-up, and plan notifications use the requested subjects', () => {
  assert.equal(
    buildInboxNotification({ kind: 'contact', name: 'Jamie', adminPath: '/admin/requests', fields: [] }).subject,
    'New contact message — Jamie'
  );
  assert.equal(
    buildInboxNotification({ kind: 'signup', name: 'Riley', adminPath: '/admin/customers', fields: [] }).subject,
    'New customer sign-up — Riley'
  );
  assert.equal(
    buildInboxNotification({ kind: 'plan', name: 'Morgan', adminPath: '/admin/purchases', fields: [] }).subject,
    'New plan request — Morgan'
  );
  assert.equal(adminInboxUrl('/admin/purchases', 'https://preview.example.test/'), 'https://preview.example.test/admin/purchases');
});

test('plan notification includes the reference, package, amount, and payment instruction', () => {
  const instruction =
    "You'll receive a formal PayPal invoice from Premium TechNoir LLC for this request. Please pay only through that invoice (or Zelle if we confirm it with you), quoting your reference number. Work starts after payment.";
  const message = buildInboxNotification({
    kind: 'plan',
    name: 'Morgan',
    adminPath: '/admin/purchases',
    note: instruction,
    fields: [
      { label: 'Reference', value: 'PTN-2027-0001' },
      { label: 'Package', value: 'Invoice and net terms' },
      { label: 'Amount', value: '$1,250.00' },
    ],
  });
  assert.match(message.text, /Reference: PTN-2027-0001/);
  assert.match(message.text, /Package: Invoice and net terms/);
  assert.match(message.text, /Amount: \$1,250.00/);
  assert.match(message.text, /You'll receive a formal PayPal invoice from Premium TechNoir LLC/);
  assert.match(message.html, /PTN-2027-0001/);
  assert.equal(/paypal\.me|zelle\.com|https?:\/\/paypal/i.test(message.text + message.html), false);
});

test('a failed Cloudflare send does not throw', async () => {
  const result = await sendInboxNotification(
    {
      kind: 'plan',
      name: 'Test Buyer',
      adminPath: '/admin/purchases',
      fields: [{ label: 'Email', value: 'test-buyer@example.com' }],
    },
    {
      async send() {
        throw new Error('binding unavailable');
      },
    }
  );
  assert.deepEqual(result, { sent: false, reason: 'send-failed' });
});

test('a missing Cloudflare EMAIL binding does not throw', async () => {
  const result = await sendInboxNotification(
    { kind: 'signup', name: 'New Customer', adminPath: '/admin/customers', fields: [] },
    null
  );
  assert.deepEqual(result, { sent: false, reason: 'not-configured' });
});

test('wrangler sends notifications through the EMAIL binding and notify subdomain', () => {
  const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(cfg, /"send_email": \[\{ "name": "EMAIL" \}\]/);
  assert.match(cfg, /"NOTIFY_EMAIL": "directsales@premiumtechnoir.org"/);
  assert.match(cfg, /"NOTIFY_FROM_EMAIL": "notifications@notify.premiumtechnoir.org"/);
  assert.equal(cfg.includes('email routing'), false);
});
