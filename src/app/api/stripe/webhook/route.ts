import type { NextRequest } from 'next/server';
import { handleStripeWebhook } from '@/lib/stripe/handleWebhook';

export const runtime = 'nodejs';

/**
 * Signature-verified Stripe webhook for hosted Checkout and approved-quote payments.
 * STRIPE_WEBHOOK_SECRET must be set before events are accepted. A missing secret
 * returns 503 and does not read the body as a trusted event.
 *
 * Subscribe this URL (or the existing /api/webhooks/stripe, which uses the same
 * handler) to checkout.session.completed, checkout.session.async_payment_succeeded,
 * checkout.session.async_payment_failed, payment_intent.succeeded, and charge.dispute.*.
 */
export function POST(request: NextRequest) {
  return handleStripeWebhook(request);
}
