import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';

/**
 * Stripe and PayPal both deliver webhooks at-least-once and keep retrying
 * for days — this ledger makes fulfillment idempotent against redelivery of
 * the same event. Redis-backed when configured (durable across Vercel's
 * serverless instances, which do NOT share the in-memory store below, so a
 * retry landing on a different instance would otherwise see a "fresh",
 * empty ledger and re-fulfill); falls back to the original in-memory
 * globalSingleton otherwise, same "disabled until configured" convention as
 * src/lib/admin/requests.ts. The in-memory path is known-lossy in
 * production (see src/lib/globalStore.ts's header comment) — it exists so
 * local dev and any deploy that hasn't provisioned Redis yet keep working,
 * not as a long-term dedup strategy.
 */
const PROCESSED = globalSingleton('processedStripeEvents', (): Set<string> => new Set());

// Comfortably covers both providers' webhook retry windows (Stripe retries
// for up to 3 days; PayPal's is shorter) without the ledger growing forever.
const TTL_SECONDS = 7 * 24 * 60 * 60;

function eventKey(eventId: string): string {
  return `webhookevents:${eventId}`;
}

export async function hasProcessedEvent(eventId: string): Promise<boolean> {
  if (isRedisConfigured()) return (await redis.exists(eventKey(eventId))) === 1;
  return PROCESSED.has(eventId);
}

export async function markEventProcessed(eventId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(eventKey(eventId), '1', { ex: TTL_SECONDS });
    return;
  }
  PROCESSED.add(eventId);
}
