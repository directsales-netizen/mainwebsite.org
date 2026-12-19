import { NextResponse, type NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { requireStripeConfigured } from '@/lib/stripe/client';
import { classifyStripeSecret, STRIPE_PREVIEW_MESSAGE } from '@/lib/stripe/mode';
import { getPendingCheckout, deletePendingCheckout, type PendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { hasProcessedEvent, markEventProcessed } from '@/lib/checkout/processedEvents';
import { fulfillPendingCheckout } from '@/lib/checkout/fulfillPendingCheckout';
import { markApprovedQuotePaid } from '@/lib/checkout/approvedQuotes';
import type { StripeRiskSignals } from '@/lib/fraud/riskEngine';
import { recordDispute } from '@/lib/fraud/disputes';
import { findOrderByProviderReference } from '@/lib/chat/orders';
import { logActivity } from '@/lib/admin/activityLog';
import { paidAmountMatches } from '@/lib/checkout/paidAmount';

/**
 * Verifies the Stripe-Signature header before any event is read, then runs
 * the same fulfillment path as /api/webhooks/stripe. Both URLs call this.
 */
export async function handleStripeWebhook(request: NextRequest): Promise<NextResponse> {
  if (classifyStripeSecret(process.env.STRIPE_SECRET_KEY) === 'missing') {
    console.warn('[stripe webhook] STRIPE_SECRET_KEY is not set — webhook disabled until configured.');
    return NextResponse.json({ error: 'Payments are not configured yet.', message: STRIPE_PREVIEW_MESSAGE }, { status: 503 });
  }

  const { stripe, response } = requireStripeConfigured();
  if (!stripe) return response;

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.warn('[stripe webhook] STRIPE_WEBHOOK_SECRET is not set — webhook disabled until configured.');
    return NextResponse.json(
      {
        error: 'Webhook not configured.',
        message: 'Signature verification is ready and will run once STRIPE_WEBHOOK_SECRET is connected.',
      },
      { status: 503 }
    );
  }

  const signature = request.headers.get('stripe-signature');
  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    if (!signature) throw new Error('Missing stripe-signature header');
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error('[stripe webhook] Signature verification failed:', error);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  if (await hasProcessedEvent(event.id)) {
    return NextResponse.json({ received: true });
  }

  await dispatchStripeEvent(stripe, event);
  await markEventProcessed(event.id);
  return NextResponse.json({ received: true });
}

async function dispatchStripeEvent(stripe: Stripe, event: Stripe.Event): Promise<void> {
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    await fulfillCheckoutSession(stripe, event.data.object as Stripe.Checkout.Session);
    return;
  }

  if (event.type === 'checkout.session.async_payment_failed') {
    const session = event.data.object as Stripe.Checkout.Session;
    console.warn(`[stripe webhook] Async payment failed for session ${session.id}.`);
    await deletePendingCheckout(session.id);
    return;
  }

  if (event.type === 'payment_intent.succeeded') {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const pending = await getPendingCheckout(paymentIntent.id);
    if (!pending) {
      console.warn(`[stripe webhook] No pending checkout found for payment intent ${paymentIntent.id} — ignoring.`);
      return;
    }
    if (!(await captureMatchesCart(pending, paymentIntent.amount_received || paymentIntent.amount, paymentIntent.currency, paymentIntent.id))) {
      await deletePendingCheckout(paymentIntent.id);
      return;
    }
    const riskSignals = await getStripeRiskSignals(stripe, paymentIntent.id);
    await fulfillPendingCheckout(pending, paymentIntent.id, riskSignals);
    await deletePendingCheckout(paymentIntent.id);
    return;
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
}

async function fulfillCheckoutSession(stripe: Stripe, session: Stripe.Checkout.Session): Promise<void> {
  // Delayed payment methods emit completed while still unpaid. Wait for async_payment_succeeded.
  if (session.payment_status !== 'paid') {
    console.warn(`[stripe webhook] Session ${session.id} is ${session.payment_status} — not fulfilling yet.`);
    return;
  }

  const pending = await getPendingCheckout(session.id);
  if (!pending) {
    console.warn(`[stripe webhook] No pending checkout found for session ${session.id} — ignoring.`);
    return;
  }

  const enriched = withSessionCustomer(pending, session);
  if (enriched.email.endsWith('@premiumtechnoir.invalid')) {
    console.error(`[stripe webhook] Session ${session.id} completed without a customer email. Not fulfilling.`);
    return;
  }

  if (!(await captureMatchesCart(enriched, session.amount_total ?? undefined, session.currency, session.id))) {
    await deletePendingCheckout(session.id);
    return;
  }

  const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  const riskSignals = paymentIntentId ? await getStripeRiskSignals(stripe, paymentIntentId) : undefined;
  await fulfillPendingCheckout(enriched, paymentIntentId ?? session.id, riskSignals);
  if (enriched.sourceQuoteReference) await markApprovedQuotePaid(enriched.sourceQuoteReference);
  await deletePendingCheckout(session.id);
}

function withSessionCustomer(pending: PendingCheckout, session: Stripe.Checkout.Session): PendingCheckout {
  const details = session.customer_details;
  const shipping = session.collected_information?.shipping_details;
  const address = shipping?.address?.line1 ? shipping.address : details?.address;
  const next: PendingCheckout = { ...pending };
  const email = details?.email?.trim().toLowerCase();
  if (email) next.email = email;
  const name = shipping?.name?.trim() || details?.name?.trim();
  if (name) next.name = name;
  if (address?.line1 && address.city && address.state && address.postal_code) {
    next.shippingAddress = {
      line1: address.line1,
      line2: address.line2 ?? undefined,
      city: address.city,
      state: address.state,
      zip: address.postal_code,
    };
  }
  if (details?.phone) next.phone = details.phone.slice(0, 30);
  return next;
}

async function getStripeRiskSignals(stripe: Stripe, paymentIntentId: string): Promise<StripeRiskSignals | undefined> {
  try {
    const expanded = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] });
    const charge = expanded.latest_charge as Stripe.Charge | null;
    if (!charge || typeof charge === 'string') return undefined;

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
