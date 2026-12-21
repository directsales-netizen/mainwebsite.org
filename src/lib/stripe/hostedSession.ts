import type Stripe from 'stripe';
import { stashPendingCheckout, type PendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { isPendingCheckoutStorageDurable } from '@/lib/checkout/pendingCheckouts';
import { stripeJson } from '@/lib/stripe/guard';
import type { NextResponse } from 'next/server';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function randomLetters(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let value = '';
  for (const byte of bytes) value += LETTERS[byte % LETTERS.length];
  return value;
}

/** Stable per server process so Dashboard reporting can group this preview's sessions. */
const INTEGRATION_SUFFIX = randomLetters(8);

export function integrationIdentifier(flow: 'catalog' | 'quote'): string {
  return `technoir_${flow}_${INTEGRATION_SUFFIX}`;
}

export const ADDRESS_COLLECTED_AT_CHECKOUT: PendingCheckout['shippingAddress'] = {
  line1: 'Collected at Stripe Checkout',
  city: 'Pending',
  state: 'NA',
  zip: '00000',
};

export function checkoutOrigin(request: Request): string {
  return new URL(request.url).origin;
}

/**
 * Creates a hosted Checkout Session and stashes the server-priced cart under the session id.
 * Expires the session if the stash fails, so a customer cannot pay an order we cannot record.
 */
export async function openHostedCheckout(input: {
  stripe: Stripe;
  origin: string;
  lineItems: Stripe.Checkout.SessionCreateParams.LineItem[];
  pending: PendingCheckout;
  customerEmail?: string;
  collectShipping: boolean;
  metadata: Record<string, string>;
  flow: 'catalog' | 'quote';
}): Promise<{ ok: true; url: string; id: string } | { ok: false; response: NextResponse }> {
  if (!(await isPendingCheckoutStorageDurable())) {
    return {
      ok: false,
      response: stripeJson(
        {
          error: 'Payments cannot be completed until order storage is configured. No charge was started.',
          message: 'Payments cannot be completed until order storage is configured. No charge was started.',
          code: 'storage_unconfigured',
        },
        503
      ),
    };
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await input.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: input.lineItems,
      success_url: `${input.origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${input.origin}/checkout/cancel`,
      billing_address_collection: 'auto',
      ...(input.collectShipping ? { shipping_address_collection: { allowed_countries: ['US'] } } : {}),
      ...(input.customerEmail ? { customer_email: input.customerEmail } : {}),
      metadata: input.metadata,
      integration_identifier: integrationIdentifier(input.flow),
    });
  } catch (error) {
    console.error(`[stripe checkout] Stripe refused the Checkout Session: ${describeStripeError(error)}`);
    return {
      ok: false,
      response: stripeJson(
        {
          error: "We couldn't open the secure payment page. No charge was made. Please try again, or contact us to complete your order.",
          code: 'stripe_error',
        },
        502
      ),
    };
  }

  if (!session.url) {
    await input.stripe.checkout.sessions.expire(session.id).catch(() => undefined);
    return {
      ok: false,
      response: stripeJson({ error: 'Stripe did not return a payment page. No charge was started.', code: 'missing_url' }, 502),
    };
  }

  try {
    await stashPendingCheckout(session.id, input.pending);
  } catch (error) {
    console.error('[stripe checkout] Failed to store the pending checkout; expiring the Checkout Session:', error);
    await input.stripe.checkout.sessions.expire(session.id).catch((expireError) => {
      console.error('[stripe checkout] Failed to expire Checkout Session after a storage error:', expireError);
    });
    return {
      ok: false,
      response: stripeJson(
        {
          error: 'Payments cannot be completed until order storage is configured. No charge was started.',
          code: 'storage_unconfigured',
        },
        503
      ),
    };
  }

  return { ok: true, url: session.url, id: session.id };
}

/**
 * One line naming why Stripe refused a call: its error type, code, HTTP status,
 * request id and message. Stripe masks API keys in its own messages, and any
 * key-shaped text is masked again here, so this is safe to log.
 */
export function describeStripeError(error: unknown): string {
  if (!error || typeof error !== 'object') return String(error);
  const e = error as { type?: unknown; code?: unknown; statusCode?: unknown; requestId?: unknown; param?: unknown; message?: unknown };
  const parts = [
    e.type && `type=${String(e.type)}`,
    e.code && `code=${String(e.code)}`,
    e.statusCode && `status=${String(e.statusCode)}`,
    e.param && `param=${String(e.param)}`,
    e.requestId && `request=${String(e.requestId)}`,
    e.message && `message=${String(e.message)}`,
  ].filter(Boolean);
  return parts.join(' ').replace(/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9*]+/g, '$1_$2_[masked]');
}
