import { NextResponse, type NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { requireStripeConfigured, stripeCryptoProvider } from '@/lib/stripe/client';
import { ADDRESS_COLLECTED_AT_CHECKOUT } from '@/lib/stripe/hostedSession';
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
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret, undefined, stripeCryptoProvider);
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

  if (event.type === 'payment_intent.payment_failed') {
    // The customer stays on the checkout page and can retry on the same
    // PaymentIntent, so the pending checkout is kept; a later
    // payment_intent.succeeded still fulfills it. Recorded for the admin log.
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const pending = await getPendingCheckout(paymentIntent.id);
    if (!pending) return;
    const reason = paymentIntent.last_payment_error?.message ?? paymentIntent.last_payment_error?.code ?? 'unknown reason';
    await logUnpaidCheckout('payment-failed', paymentIntent.id, pending, reason);
    return;
  }

  // Terminal: these payments can no longer succeed. Drop the pending checkout
  // so it can't be fulfilled later, and log why.
  if (event.type === 'payment_intent.canceled') {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    await dropPendingCheckout('checkout-cancelled', paymentIntent.id, `cancelled (${paymentIntent.cancellation_reason ?? 'no reason given'})`);
    return;
  }
  if (event.type === 'checkout.session.expired') {
    const session = event.data.object as Stripe.Checkout.Session;
    await dropPendingCheckout('checkout-cancelled', session.id, 'checkout link expired before payment');
    return;
  }
  if (event.type === 'checkout.session.async_payment_failed') {
    const session = event.data.object as Stripe.Checkout.Session;
    await dropPendingCheckout('payment-failed', session.id, 'delayed payment failed');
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

async function logUnpaidCheckout(action: string, reference: string, pending: PendingCheckout, reason: string): Promise<void> {
  await logActivity({
    actor: 'stripe-webhook',
    action,
    target: `stripe ${reference}`,
    detail: `${pending.email} — $${pending.subtotal.toFixed(2)} — ${reason}`,
  });
}

async function dropPendingCheckout(action: string, reference: string, reason: string): Promise<void> {
  const pending = await getPendingCheckout(reference);
  if (!pending) return;
  await deletePendingCheckout(reference);
  await logUnpaidCheckout(action, reference, pending, reason);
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
  if (isPlaceholderEmail(enriched.email)) {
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

function isPlaceholderEmail(email: string): boolean {
  return email.endsWith('@premiumtechnoir.invalid');
}

/**
 * Fills in what the customer typed on Stripe's page instead of ours. Details
 * we already have are kept: Stripe may also return a billing address, which
 * must not replace the shipping address entered at checkout.
 */
function withSessionCustomer(pending: PendingCheckout, session: Stripe.Checkout.Session): PendingCheckout {
  const details = session.customer_details;
  const shipping = session.collected_information?.shipping_details;
  const next: PendingCheckout = { ...pending };

  const email = details?.email?.trim().toLowerCase();
  if (email && isPlaceholderEmail(pending.email)) {
    next.email = email;
    const name = shipping?.name?.trim() || details?.name?.trim();
    if (name) next.name = name;
  }

  const address = shipping?.address?.line1 ? shipping.address : details?.address;
  const needsAddress = pending.shippingAddress.line1 === ADDRESS_COLLECTED_AT_CHECKOUT.line1;
  if (needsAddress && address?.line1 && address.city && address.state && address.postal_code) {
    next.shippingAddress = {
      line1: address.line1,
      line2: address.line2 ?? undefined,
      city: address.city,
      state: address.state,
      zip: address.postal_code,
    };
  }
  if (!pending.phone && details?.phone) next.phone = details.phone.slice(0, 30);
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
