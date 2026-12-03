import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';

export interface PendingCheckoutItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

export interface PendingCheckout {
  email: string;
  name: string;
  items: PendingCheckoutItem[];
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
  };
  subtotal: number;
  createdAt: string;
  /** Set only when this Stripe session was created via purchase-inquiry approval, so the webhook can flip the originating PurchaseInquiry to 'converted'. */
  sourceInquiryId?: string;
  /** Optional customer-entered order note from the checkout page, surfaced to admin activity log on fulfillment. */
  notes?: string;
  /**
   * Which payment rail created this — stamped onto the resulting order so
   * admin refunds know which provider API to call. Deliberately no
   * `providerReference` field here: for PayPal, the only id known when this
   * is stashed is the Order ID (the map key), but refunds need the *capture*
   * id, which only exists after capture succeeds. Fulfillment always passes
   * the real, final reference explicitly (see fulfillPendingCheckout in
   * src/app/api/webhooks/stripe/route.ts) rather than trusting a stashed one.
   */
  paymentProvider: 'stripe' | 'paypal';
  /** Captured once at checkout-creation time — carried through to the order record for the fraud review queue. */
  clientIp?: string;
  phone?: string;
}

/**
 * Bridges "Stripe Checkout Session created" to "webhook confirms payment" —
 * no order exists until the webhook fires, so a browser tab closed before
 * payment never creates a phantom order.
 *
 * Redis-backed when configured (durable across Vercel's serverless
 * instances — see src/lib/checkout/processedEvents.ts's header comment for
 * the full rationale, which applies identically here: a webhook landing on
 * a different instance than the one that stashed this entry must still be
 * able to find it, or a paid order silently never gets created). Falls
 * back to the original in-memory globalSingleton otherwise.
 */
const PENDING = globalSingleton('pendingCheckouts', (): Map<string, PendingCheckout> => new Map());

// Generous enough to cover PayPal's rarer PENDING-at-capture-time settlement
// (e.g. eCheck funding) without leaking entries forever; an abandoned
// checkout (tab closed, payment never completed) simply expires unused.
const TTL_SECONDS = 14 * 24 * 60 * 60;

function pendingKey(id: string): string {
  return `pendingcheckout:${id}`;
}

export async function stashPendingCheckout(id: string, checkout: PendingCheckout): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(pendingKey(id), checkout, { ex: TTL_SECONDS });
    return;
  }
  PENDING.set(id, checkout);
}

export async function getPendingCheckout(id: string): Promise<PendingCheckout | null> {
  if (isRedisConfigured()) return (await redis.get<PendingCheckout>(pendingKey(id))) ?? null;
  return PENDING.get(id) ?? null;
}

export async function deletePendingCheckout(id: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.del(pendingKey(id));
    return;
  }
  PENDING.delete(id);
}
