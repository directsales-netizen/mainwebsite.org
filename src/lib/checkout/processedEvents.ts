import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import {
  getCheckoutD1,
  d1HasProcessedEvent,
  d1MarkEventProcessed,
  d1ClaimEvent,
  d1ReleaseEvent,
} from '@/lib/checkout/d1CheckoutStore';

/**
 * Idempotency ledger shared by every payment confirmation path (Stripe and
 * PayPal webhooks, PayPal capture, Paysafe payment call and webhook).
 * Providers deliver webhooks at-least-once, and a browser-driven
 * confirmation can race its own webhook — this keeps each payment from being
 * fulfilled twice.
 *
 * Redis-backed when configured, otherwise Cloudflare D1 (BOOKING_DB) on the
 * storefront Worker, because the racing requests can land on different
 * isolates. In-memory fallback is for local dev only.
 */
const PROCESSED = globalSingleton('processedStripeEvents', (): Set<string> => new Set());

/** Keys outlive any provider's webhook retry window by a wide margin. */
const LEDGER_TTL_SECONDS = 90 * 24 * 60 * 60;

function ledgerKey(eventId: string): string {
  return `checkout:processed:${eventId}`;
}

export async function hasProcessedEvent(eventId: string): Promise<boolean> {
  if (isRedisConfigured()) {
    return (await redis.exists(ledgerKey(eventId))) === 1;
  }
  const d1 = await getCheckoutD1();
  if (d1) return d1HasProcessedEvent(d1, eventId);
  return PROCESSED.has(eventId);
}

export async function markEventProcessed(eventId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(ledgerKey(eventId), 1, { ex: LEDGER_TTL_SECONDS });
    return;
  }
  const d1 = await getCheckoutD1();
  if (d1) {
    await d1MarkEventProcessed(d1, eventId, LEDGER_TTL_SECONDS);
    return;
  }
  PROCESSED.add(eventId);
}

/**
 * Atomically claims `eventId`. Returns true for exactly one caller — every
 * concurrent or later caller gets false. Use this (not has/mark) wherever two
 * paths can confirm the same payment at the same moment.
 */
export async function claimEvent(eventId: string): Promise<boolean> {
  if (isRedisConfigured()) {
    const result = await redis.set(ledgerKey(eventId), 1, { nx: true, ex: LEDGER_TTL_SECONDS });
    return result === 'OK';
  }
  const d1 = await getCheckoutD1();
  if (d1) return d1ClaimEvent(d1, eventId, LEDGER_TTL_SECONDS);
  if (PROCESSED.has(eventId)) return false;
  PROCESSED.add(eventId);
  return true;
}

/** Releases a claim when the claimed work failed, so a provider retry can try again. */
export async function releaseEvent(eventId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.del(ledgerKey(eventId));
    return;
  }
  const d1 = await getCheckoutD1();
  if (d1) {
    await d1ReleaseEvent(d1, eventId);
    return;
  }
  PROCESSED.delete(eventId);
}
