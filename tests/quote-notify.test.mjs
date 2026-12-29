import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuoteNotificationHtml } from '../src/lib/quote/notifyQuote.ts';

test('quote notification email includes buyer, frequency, supply list, and reference', () => {
  const html = buildQuoteNotificationHtml({
    reference: 'QTE-20261229-ABC123',
    quote: {
      name: 'Alex Rivera',
      email: 'alex@example.com',
      phone: '3055550100',
      organization: 'Example Lab',
      orderFrequency: 'Monthly',
      supplyList: '12 cases of wipes\n4 cartons of cups',
      items: [],
    },
    lines: [{ catalogItemId: 'laboratory-clinical', title: 'Laboratory & Clinical Consumables', price: 0, quantity: 25 }],
  });

  assert.match(html, /QTE-20261229-ABC123/);
  assert.match(html, /Alex Rivera/);
  assert.match(html, /Example Lab/);
  assert.match(html, /alex@example.com/);
  assert.match(html, /3055550100/);
  assert.match(html, /Monthly/);
  assert.match(html, /12 cases of wipes/);
  assert.match(html, /Laboratory &amp; Clinical Consumables|Laboratory & Clinical Consumables/);
  assert.doesNotMatch(html, /<script>/);
});

test('quote notification escapes buyer-supplied HTML', () => {
  const html = buildQuoteNotificationHtml({
    reference: 'QTE-1',
    quote: {
      name: '<script>alert(1)</script>',
      email: 'alex@example.com',
      supplyList: '<b>list</b>',
      items: [],
    },
    lines: [],
  });
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;b&gt;list&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<script>alert/);
});
