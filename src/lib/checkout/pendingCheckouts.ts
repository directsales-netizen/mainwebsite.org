import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import type { PaymentProvider } from '@/types/admin';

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
  /** Set when this session pays an approved B2B quote. The amount is the quote's, not a catalog price. */
  sourceQuoteReference?: string;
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
  paymentProvider: PaymentProvider;
  /** True when checkout started without a customer session. Lets the PayPal capture route finish a guest checkout without asking for a login. */
  guest?: boolean;
  /** Captured once at checkout-creation time — carried through to the order record for the fraud review queue. */
  clientIp?: string;
  phone?: string;
}

/**
 * Bridges "payment started" (Stripe PaymentIntent/Checkout Session, PayPal
 * Order, Paysafe merchantRefNum) to "payment verified" — no order exists
 * until the provider confirms payment, so a tab closed before payment never
 * creates a phantom order.
 *
 * Stored in Redis when configured: the confirming request (webhook, capture,
 * Paysafe payment call) can land on a different serverless instance than the
 * one that started checkout, and an in-memory map there would be empty —
 * meaning a customer could be charged with no order recorded. The in-memory
 * fallback is for local development only (single process).
 */
const PENDING = globalSingleton('pendingCheckouts', (): Map<string, PendingCheckout> => new Map());

/** Long enough for slow/held payments to settle via webhook; short enough not to accumulate. */
const PENDING_TTL_SECONDS = 3 * 24 * 60 * 60;

function pendingKey(providerId: string): string {
  return `checkout:pending:${providerId}`;
}

export async function stashPendingCheckout(providerId: string, checkout: PendingCheckout): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(pendingKey(providerId), checkout, { ex: PENDING_TTL_SECONDS });
    return;
  }
  warnInMemory();
  PENDING.set(providerId, checkout);
}

export async function getPendingCheckout(providerId: string): Promise<PendingCheckout | null> {
  if (isRedisConfigured()) {
    return (await redis.get<PendingCheckout>(pendingKey(providerId))) ?? null;
  }
  return PENDING.get(providerId) ?? null;
}

export async function deletePendingCheckout(providerId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.del(pendingKey(providerId));
    return;
  }
  PENDING.delete(providerId);
}

let warned = false;
function warnInMemory(): void {
  if (warned) return;
  warned = true;
  console.warn('[checkout] Redis is not configured — pending checkouts are kept in memory only. Fine for local development; NOT safe for a deployed site. See src/lib/redis.ts.');
}
