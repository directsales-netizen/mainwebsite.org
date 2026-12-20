import { type NextRequest } from 'next/server';
import { getApprovedQuote, replaceApprovedQuote } from '@/lib/checkout/approvedQuotes';
import { requireStripeConfigured } from '@/lib/stripe/client';
import { guardStripePost, stripeJson, stripeKeyGate } from '@/lib/stripe/guard';
import { ADDRESS_COLLECTED_AT_CHECKOUT, checkoutOrigin, openHostedCheckout } from '@/lib/stripe/hostedSession';
import { formatUsdFromCents, quoteChargeCents } from '@/lib/stripe/money';
import type { PendingCheckout } from '@/lib/checkout/pendingCheckouts';

export const runtime = 'nodejs';

const NOT_FOUND = {
  error: "We couldn't find an approved quote for that reference and email.",
  message: "We couldn't find an approved quote for that reference and email.",
  code: 'quote_not_found',
};

/**
 * One-time hosted Checkout for an approved B2B / government / custom quote.
 * The amount is quote.amountCents. Amount, price, and items on the request are ignored.
 * Live keys also need STRIPE_LIVE_CHECKOUT=on. Shop catalog prices are not read.
 */
export async function POST(request: NextRequest) {
  const guard = await guardStripePost(request);
  if (!guard.ok) return guard.response;

  let body: { reference?: unknown; email?: unknown };
  try {
    body = await request.json();
  } catch {
    return stripeJson({ error: 'Invalid request.', code: 'invalid_request' }, 400);
  }

  const reference = typeof body.reference === 'string' ? body.reference.trim().toUpperCase() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!reference || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return stripeJson({ error: 'Enter the quote reference and the email on the quote.', code: 'invalid_request' }, 400);
  }

  const quote = await getApprovedQuote(reference);
  if (!quote || quote.email !== email) {
    return stripeJson(NOT_FOUND, 404);
  }
  if (quote.status === 'paid') {
    return stripeJson(
      { error: 'This quote has already been paid. A receipt was sent when the payment completed.', message: 'This quote has already been paid.', code: 'quote_paid' },
      409
    );
  }
  if (quote.status !== 'approved') {
    return stripeJson(
      { error: 'This quote is no longer payable. Contact us and we will issue a new invoice.', code: 'quote_not_payable' },
      409
    );
  }

  const keyGate = stripeKeyGate();
  if (keyGate) return keyGate;

  const { stripe, response } = requireStripeConfigured();
  if (!stripe) return response;

  if (quote.checkoutSessionId) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(quote.checkoutSessionId);
      if (existing.payment_status === 'paid') {
        return stripeJson({ error: 'This quote has already been paid.', code: 'quote_paid' }, 409);
      }
      if (existing.status === 'open' && existing.url) {
        return stripeJson({ url: existing.url, message: 'Continue to Stripe to pay this quote.' }, 200);
      }
    } catch (error) {
      console.error('[stripe payment-link] Could not reuse the previous Checkout Session:', error);
    }
  }

  const amountCents = quoteChargeCents(quote);
  const pending: PendingCheckout = {
    email: quote.email,
    name: quote.contactName,
    items: [
      {
        productId: `quote:${quote.reference}`,
        title: quote.description,
        price: amountCents / 100,
        quantity: 1,
      },
    ],
    shippingAddress: ADDRESS_COLLECTED_AT_CHECKOUT,
    subtotal: amountCents / 100,
    notes: `${quote.organization} — quote ${quote.reference}`,
    createdAt: new Date().toISOString(),
    paymentProvider: 'stripe',
    clientIp: guard.ip,
    sourceQuoteReference: quote.reference,
  };

  const opened = await openHostedCheckout({
    stripe,
    origin: checkoutOrigin(request),
    flow: 'quote',
    customerEmail: quote.email,
    collectShipping: false,
    metadata: { flow: 'approved-quote', quoteReference: quote.reference },
    lineItems: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: amountCents,
          product_data: {
            name: quote.description.slice(0, 250),
            description: `${quote.organization} · ${quote.reference} · ${formatUsdFromCents(amountCents)}`.slice(0, 500),
          },
        },
      },
    ],
    pending,
  });

  if (!opened.ok) return opened.response;

  await replaceApprovedQuote({ ...quote, checkoutSessionId: opened.id });
  return stripeJson({ url: opened.url, message: 'Continue to Stripe to pay this quote.' }, 200);
}
