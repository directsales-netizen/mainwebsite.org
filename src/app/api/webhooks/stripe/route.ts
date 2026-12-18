import { NextResponse, type NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { requireStripeConfigured, stripeCryptoProvider } from '@/lib/stripe/client';
import { getPendingCheckout, deletePendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { hasProcessedEvent, markEventProcessed } from '@/lib/checkout/processedEvents';
import { fulfillPendingCheckout } from '@/lib/checkout/fulfillPendingCheckout';
import type { StripeRiskSignals } from '@/lib/fraud/riskEngine';
import { recordDispute } from '@/lib/fraud/disputes';
import { findOrderByProviderReference } from '@/lib/chat/orders';
import { logActivity } from '@/lib/admin/activityLog';
import { paidAmountMatches } from '@/lib/checkout/paidAmount';
import type { PendingCheckout } from '@/lib/checkout/pendingCheckouts';

export const runtime = 'nodejs';

/** Reads Radar's outcome + AVS/CVC checks off the charge — undefined (rather than thrown) on any retrieval failure, since this is a risk *enrichment*, not a requirement for fulfillment. */
async function getStripeRiskSignals(stripe: Stripe, paymentIntentId: string): Promise<StripeRiskSignals | undefined> {
  try {
    const expanded = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] });
    const charge = expanded.latest_charge as Stripe.Charge | null;
    if (!charge) return undefined;

    return {
      riskLevel: charge.outcome?.risk_level ?? undefined,
      riskScore: charge.outcome?.risk_score ?? undefined,
      cvcCheck: charge.payment_method_details?.card?.checks?.cvc_check,
      avsLine1Check: charge.payment_method_details?.card?.checks?.address_line1_check,
      avsPostalCheck: charge.payment_method_details?.card?.checks?.address_postal_code_check,
      cardCountry: charge.payment_method_details?.card?.country,
    };
  } catch (error) {
    console.error('[stripe webhook] Failed to retrieve charge risk signals:', error);
    return undefined;
  }
}

export async function POST(request: NextRequest) {
  const { stripe, response } = requireStripeConfigured();
  if (!stripe) return response;

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.warn('[stripe webhook] STRIPE_WEBHOOK_SECRET is not set — webhook disabled until configured.');
    return NextResponse.json({ error: 'Webhook not configured.' }, { status: 503 });
  }

  const signature = request.headers.get('stripe-signature');
  // Raw bytes are required for signature verification — never call
  // request.json() here, it would consume/reformat the body first.
  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    if (!signature) throw new Error('Missing stripe-signature header');
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret, undefined, stripeCryptoProvider);
  } catch (error) {
    console.error('[stripe webhook] Signature verification failed:', error);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  // Stripe delivers webhooks at-least-once — this makes redelivery a no-op
  // instead of double-fulfilling an order.
  if (await hasProcessedEvent(event.id)) {
    return NextResponse.json({ received: true });
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    // Hosted-redirect flow — only the purchase-inquiry approval email link
    // uses this today (see src/app/api/admin/purchase-inquiries/[id]/route.ts).
    const session = event.data.object as Stripe.Checkout.Session;
    const pending = await getPendingCheckout(session.id);

    if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
      // Delayed-notification methods complete the session before the money
      // arrives; checkout.session.async_payment_succeeded follows and fulfills.
      console.info(`[stripe webhook] Session ${session.id} completed with payment_status=${session.payment_status} — waiting for the async result.`);
    } else if (!pending) {
      console.warn(`[stripe webhook] No pending checkout found for session ${session.id} — ignoring.`);
    } else if (!(await captureMatchesCart(pending, session.amount_total ?? undefined, session.currency, session.id))) {
      await deletePendingCheckout(session.id);
    } else {
      // A refund is issued against the PaymentIntent, not the Checkout Session.
      const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
      const riskSignals = paymentIntentId ? await getStripeRiskSignals(stripe, paymentIntentId) : undefined;
      await fulfillPendingCheckout(pending, paymentIntentId ?? session.id, riskSignals);
      await deletePendingCheckout(session.id);
    }
  }

  if (event.type === 'payment_intent.succeeded') {
    // Embedded Stripe Elements flow — the cart checkout page
    // (src/app/api/checkout/session/route.ts) creates the PaymentIntent.
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const pending = await getPendingCheckout(paymentIntent.id);

    if (!pending) {
      console.warn(`[stripe webhook] No pending checkout found for payment intent ${paymentIntent.id} — ignoring.`);
    } else if (!(await captureMatchesCart(pending, paymentIntent.amount_received || paymentIntent.amount, paymentIntent.currency, paymentIntent.id))) {
      await deletePendingCheckout(paymentIntent.id);
    } else {
      const riskSignals = await getStripeRiskSignals(stripe, paymentIntent.id);
      await fulfillPendingCheckout(pending, paymentIntent.id, riskSignals);
      await deletePendingCheckout(paymentIntent.id);
    }
  }

  if (event.type === 'payment_intent.payment_failed') {
    // The customer stays on the checkout page and can retry on the same
    // PaymentIntent, so the pending checkout is kept; a later
    // payment_intent.succeeded still fulfills it. Recorded for the admin log.
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const pending = await getPendingCheckout(paymentIntent.id);
    if (pending) {
      const reason = paymentIntent.last_payment_error?.message ?? paymentIntent.last_payment_error?.code ?? 'unknown reason';
      await logActivity({
        actor: 'stripe-webhook',
        action: 'payment-failed',
        target: `stripe ${paymentIntent.id}`,
        detail: `${pending.email} — $${pending.subtotal.toFixed(2)} — ${reason}`,
      });
    }
  }

  if (event.type === 'payment_intent.canceled' || event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
    // Terminal: this payment can no longer succeed. Drop the pending checkout
    // so it can't be fulfilled later, and log why.
    const object = event.data.object as Stripe.PaymentIntent | Stripe.Checkout.Session;
    const pending = await getPendingCheckout(object.id);
    if (pending) {
      const reason =
        event.type === 'payment_intent.canceled'
          ? `cancelled (${(object as Stripe.PaymentIntent).cancellation_reason ?? 'no reason given'})`
          : event.type === 'checkout.session.expired'
            ? 'checkout link expired before payment'
            : 'delayed payment failed';
      await deletePendingCheckout(object.id);
      await logActivity({
        actor: 'stripe-webhook',
        action: event.type === 'checkout.session.async_payment_failed' ? 'payment-failed' : 'checkout-cancelled',
        target: `stripe ${object.id}`,
        detail: `${pending.email} — $${pending.subtotal.toFixed(2)} — ${reason}`,
      });
      if (pending.sourceInquiryId && event.type === 'checkout.session.expired') {
        console.warn(`[stripe webhook] Approval link for inquiry ${pending.sourceInquiryId} expired unpaid.`);
      }
    }
  }

  if (event.type === 'charge.dispute.created' || event.type === 'charge.dispute.updated' || event.type === 'charge.dispute.closed') {
    const dispute = event.data.object as Stripe.Dispute;
    const paymentIntentId = typeof dispute.payment_intent === 'string' ? dispute.payment_intent : dispute.payment_intent?.id;
    const order = paymentIntentId ? await findOrderByProviderReference(paymentIntentId) : null;

    await recordDispute({
      provider: 'stripe',
      orderId: order?.id,
      providerReference: paymentIntentId ?? dispute.id,
      amount: dispute.amount / 100,
      status: dispute.status,
    });
    await logActivity({
      actor: 'stripe-webhook',
      action: 'chargeback',
      target: order ? `order ${order.id}` : `dispute ${dispute.id}`,
      detail: `status: ${dispute.status} — $${(dispute.amount / 100).toFixed(2)}`,
    });
  }

  await markEventProcessed(event.id);
  return NextResponse.json({ received: true });
}

async function captureMatchesCart(pending: PendingCheckout, paidMinor: number | undefined, currency: string | null | undefined, reference: string): Promise<boolean> {
  if (paidAmountMatches(pending.subtotal, paidMinor, currency)) return true;
  console.error(`[stripe webhook] Amount mismatch for ${reference}: paid ${paidMinor ?? 'unknown'} ${currency ?? ''}, expected ${Math.round(pending.subtotal * 100)} USD. Not fulfilling.`);
  await logActivity({
    actor: 'stripe-webhook',
    action: 'payment-amount-mismatch',
    target: `stripe ${reference}`,
    detail: `Paid ${paidMinor ?? 'unknown'} ${currency ?? ''} cents, cart total ${Math.round(pending.subtotal * 100)} USD cents — not fulfilled.`,
  });
  return false;
}
