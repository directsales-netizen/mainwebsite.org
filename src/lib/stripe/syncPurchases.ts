import type Stripe from 'stripe';
import { requireStripeConfigured } from '@/lib/stripe/client';
import { classifyStripeSecret, isLiveStripeCheckoutEnabled } from '@/lib/stripe/mode';
import { createOrder, findOrderByProviderReference } from '@/lib/chat/orders';
import { ADDRESS_COLLECTED_AT_CHECKOUT } from '@/lib/stripe/hostedSession';

export interface PurchaseSyncResult {
  scanned: number;
  recorded: number;
  skipped: number;
  reason?: string;
}

function shippingFromSession(session: Stripe.Checkout.Session) {
  const collected = session.collected_information?.shipping_details?.address ?? session.customer_details?.address;
  if (!collected?.line1 || !collected.city || !collected.state || !collected.postal_code) {
    return ADDRESS_COLLECTED_AT_CHECKOUT;
  }
  return {
    line1: collected.line1,
    line2: collected.line2 ?? undefined,
    city: collected.city,
    state: collected.state,
    zip: collected.postal_code,
  };
}

/**
 * Records completed Stripe Checkout Sessions that the webhook missed.
 * Read-only against Stripe: this never creates a charge. Live keys are
 * used only when live checkout is already enabled on this deployment.
 */
export async function syncStripeCheckoutPurchases(limit = 40): Promise<PurchaseSyncResult> {
  const kind = classifyStripeSecret(process.env.STRIPE_SECRET_KEY);
  if (kind === 'missing') return { scanned: 0, recorded: 0, skipped: 0, reason: 'stripe-not-configured' };
  if (kind === 'live' && !isLiveStripeCheckoutEnabled()) {
    return { scanned: 0, recorded: 0, skipped: 0, reason: 'live-key-blocked' };
  }

  const { stripe } = requireStripeConfigured();
  if (!stripe) return { scanned: 0, recorded: 0, skipped: 0, reason: 'stripe-not-configured' };

  const sessions = await stripe.checkout.sessions.list({
    limit: Math.max(1, Math.min(100, limit)),
    status: 'complete',
  });

  let recorded = 0;
  let skipped = 0;
  for (const session of sessions.data) {
    if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
      skipped += 1;
      continue;
    }
    const existing = await findOrderByProviderReference(session.id);
    if (existing) {
      skipped += 1;
      continue;
    }

    const detailed = await stripe.checkout.sessions.retrieve(session.id, { expand: ['line_items'] });
    const email = (detailed.customer_details?.email ?? detailed.customer_email ?? '').trim().toLowerCase();
    if (!email) {
      skipped += 1;
      continue;
    }
    const lineItems = detailed.line_items?.data ?? [];
    const items =
      lineItems.length > 0
        ? lineItems.map((item) => ({
            title: item.description ?? 'Stripe purchase',
            price: (item.amount_total ?? 0) / 100 / Math.max(1, item.quantity ?? 1),
            quantity: item.quantity ?? 1,
            productId: item.price?.product && typeof item.price.product === 'string' ? item.price.product : 'stripe-checkout',
          }))
        : [
            {
              title: detailed.metadata?.flow === 'quote' ? 'Approved quote payment' : 'Stripe Checkout purchase',
              price: (detailed.amount_total ?? 0) / 100,
              quantity: 1,
              productId: 'stripe-checkout',
            },
          ];

    await createOrder({
      email,
      name: detailed.customer_details?.name ?? email.split('@')[0],
      shippingAddress: shippingFromSession(detailed),
      items,
      paymentProvider: 'stripe',
      providerReference: detailed.id,
      customerNotes: detailed.metadata?.flow ? `Stripe flow: ${detailed.metadata.flow}` : undefined,
    });
    recorded += 1;
  }

  return { scanned: sessions.data.length, recorded, skipped };
}
