import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyStripeSecret, isHostedCheckoutAllowed } from '../src/lib/stripe/mode.ts';
import { catalogUnitAmountCents, dollarsToCents, quoteChargeCents } from '../src/lib/stripe/money.ts';
import { isStripeHostedCheckoutUrl } from '../src/lib/stripe/hostedUrl.ts';
import { expectedAmountMinor } from '../src/lib/checkout/paidAmount.ts';

test('stripe secret classification never treats a blank or live key as test', () => {
  assert.equal(classifyStripeSecret(undefined), 'missing');
  assert.equal(classifyStripeSecret(''), 'missing');
  assert.equal(classifyStripeSecret('   '), 'missing');
  assert.equal(classifyStripeSecret('sk_test_123'), 'test');
  assert.equal(classifyStripeSecret('rk_test_123'), 'test');
  assert.equal(classifyStripeSecret('sk_live_123'), 'live');
  assert.equal(classifyStripeSecret('rk_live_123'), 'live');
  assert.equal(classifyStripeSecret('sk_test'), 'live');
});

test('hosted checkout needs an explicit opt-in before a live key can charge', () => {
  assert.equal(isHostedCheckoutAllowed('sk_test_123', undefined), true);
  assert.equal(isHostedCheckoutAllowed('sk_live_123', undefined), false);
  assert.equal(isHostedCheckoutAllowed('sk_live_123', ''), false);
  assert.equal(isHostedCheckoutAllowed('sk_live_123', 'true'), false);
  assert.equal(isHostedCheckoutAllowed('sk_live_123', 'on'), true);
  assert.equal(isHostedCheckoutAllowed('', 'on'), false);
});

test('quote cents reject client-looking amounts that are not a clean currency value', () => {
  assert.equal(dollarsToCents('4800.00'), 480000);
  assert.equal(dollarsToCents('0.50'), 50);
  assert.equal(dollarsToCents('19.99'), 1999);
  assert.equal(dollarsToCents(19.99), 1999);
  assert.equal(dollarsToCents('19.999'), null);
  assert.equal(dollarsToCents(19.999), null);
  assert.equal(dollarsToCents('0.49'), null);
  assert.equal(dollarsToCents('-10'), null);
  assert.equal(dollarsToCents('1000000.01'), null);
  assert.equal(dollarsToCents(''), null);
  assert.equal(expectedAmountMinor(1999 / 100), 1999);
});

test('catalog and quote charges do not take a separate client price', () => {
  assert.equal(catalogUnitAmountCents(1449), 144900);
  const quote = { amountCents: 250000 };
  assert.equal(quoteChargeCents(quote), 250000);

  const paymentLink = readFileSync(new URL('../src/app/api/stripe/payment-link/route.ts', import.meta.url), 'utf8');
  assert.equal(paymentLink.includes('body.amount'), false);
  assert.equal(paymentLink.includes('body.price'), false);
  assert.match(paymentLink, /quoteChargeCents\(quote\)/);

  const checkout = readFileSync(new URL('../src/app/api/stripe/checkout/route.ts', import.meta.url), 'utf8');
  assert.equal(checkout.includes('price'), true);
  assert.equal(checkout.includes('body.price'), false);
  assert.match(checkout, /validateCartItems/);
  assert.match(checkout, /catalogUnitAmountCents\(item\.price\)/);
});

test('only Stripe-hosted https payment pages are accepted', () => {
  assert.equal(isStripeHostedCheckoutUrl('https://checkout.stripe.com/c/pay/cs_test_123'), true);
  assert.equal(isStripeHostedCheckoutUrl('https://buy.stripe.com/test_123'), true);
  assert.equal(isStripeHostedCheckoutUrl('http://checkout.stripe.com/c/pay/cs_test_123'), false);
  assert.equal(isStripeHostedCheckoutUrl('https://checkout.stripe.com.evil.example/c/pay'), false);
  assert.equal(isStripeHostedCheckoutUrl('https://evil.example/checkout.stripe.com'), false);
  assert.equal(isStripeHostedCheckoutUrl('javascript:alert(1)'), false);
});
