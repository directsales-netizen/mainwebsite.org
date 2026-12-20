import type { D1DatabaseLike } from '@/lib/booking/d1Store';

/**
 * Cloudflare D1 backing for Stripe Checkout state (pending checkouts, the
 * webhook idempotency ledger, and orders) on the storefront Worker, where
 * Upstash Redis is not configured and in-memory maps are not shared between
 * isolates. Uses the existing BOOKING_DB binding; only new tables are created
 * (see migrations/booking/0003_stripe_checkout.sql). Existing tables are not
 * touched.
 */

export const STRIPE_CHECKOUT_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS stripe_pending_checkouts (
    provider_id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS stripe_processed_events (
    event_id TEXT PRIMARY KEY,
    processed_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS storefront_orders (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    provider_reference TEXT,
    placed_date TEXT NOT NULL,
    record_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS storefront_orders_provider_reference_idx
    ON storefront_orders(provider_reference) WHERE provider_reference IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS storefront_orders_email_idx ON storefront_orders(email)`,
  `CREATE TABLE IF NOT EXISTS storefront_order_counter (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    next_id INTEGER NOT NULL
  )`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureStripeCheckoutSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of STRIPE_CHECKOUT_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

/** Returns the D1 binding on the Cloudflare Worker, or null outside it (next dev, tests). */
export async function getCheckoutD1(): Promise<D1DatabaseLike | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    const env = context.env as { BOOKING_DB?: D1DatabaseLike };
    return env.BOOKING_DB ?? null;
  } catch {
    return null;
  }
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

// ---- pending checkouts -----------------------------------------------------

export async function d1StashPendingCheckout(db: D1DatabaseLike, providerId: string, checkout: unknown, ttlSeconds: number): Promise<void> {
  await ensureStripeCheckoutSchema(db);
  const now = nowSeconds();
  await db.prepare('DELETE FROM stripe_pending_checkouts WHERE expires_at <= ?').bind(now).run();
  await db
    .prepare(
      `INSERT INTO stripe_pending_checkouts (provider_id, payload_json, created_at, expires_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(provider_id) DO UPDATE SET payload_json = excluded.payload_json, created_at = excluded.created_at, expires_at = excluded.expires_at`
    )
    .bind(providerId, JSON.stringify(checkout), new Date().toISOString(), now + ttlSeconds)
    .run();
}

export async function d1GetPendingCheckout<T>(db: D1DatabaseLike, providerId: string): Promise<T | null> {
  await ensureStripeCheckoutSchema(db);
  const row = await db
    .prepare('SELECT payload_json FROM stripe_pending_checkouts WHERE provider_id = ? AND expires_at > ?')
    .bind(providerId, nowSeconds())
    .first<{ payload_json: string }>();
  return row ? (JSON.parse(row.payload_json) as T) : null;
}

export async function d1DeletePendingCheckout(db: D1DatabaseLike, providerId: string): Promise<void> {
  await ensureStripeCheckoutSchema(db);
  await db.prepare('DELETE FROM stripe_pending_checkouts WHERE provider_id = ?').bind(providerId).run();
}

// ---- processed-event ledger ------------------------------------------------

export async function d1HasProcessedEvent(db: D1DatabaseLike, eventId: string): Promise<boolean> {
  await ensureStripeCheckoutSchema(db);
  const row = await db
    .prepare('SELECT event_id FROM stripe_processed_events WHERE event_id = ? AND expires_at > ?')
    .bind(eventId, nowSeconds())
    .first<{ event_id: string }>();
  return Boolean(row);
}

export async function d1MarkEventProcessed(db: D1DatabaseLike, eventId: string, ttlSeconds: number): Promise<void> {
  await ensureStripeCheckoutSchema(db);
  const now = nowSeconds();
  await db
    .prepare(
      `INSERT INTO stripe_processed_events (event_id, processed_at, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(event_id) DO UPDATE SET processed_at = excluded.processed_at, expires_at = excluded.expires_at`
    )
    .bind(eventId, new Date().toISOString(), now + ttlSeconds)
    .run();
}

/** Atomic claim: true for exactly one caller (INSERT wins once; an expired row may be re-claimed). */
export async function d1ClaimEvent(db: D1DatabaseLike, eventId: string, ttlSeconds: number): Promise<boolean> {
  await ensureStripeCheckoutSchema(db);
  const now = nowSeconds();
  const result = (await db
    .prepare(
      `INSERT INTO stripe_processed_events (event_id, processed_at, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(event_id) DO UPDATE SET processed_at = excluded.processed_at, expires_at = excluded.expires_at
       WHERE stripe_processed_events.expires_at <= ?`
    )
    .bind(eventId, new Date().toISOString(), now + ttlSeconds, now)
    .run()) as { meta?: { changes?: number } } | undefined;
  return (result?.meta?.changes ?? 0) > 0;
}

export async function d1ReleaseEvent(db: D1DatabaseLike, eventId: string): Promise<void> {
  await ensureStripeCheckoutSchema(db);
  await db.prepare('DELETE FROM stripe_processed_events WHERE event_id = ?').bind(eventId).run();
}

// ---- orders ----------------------------------------------------------------

export interface D1OrderLike {
  id: string;
  email: string;
  providerReference?: string;
  placedDate: string;
}

/** Same numbering as the Redis counter: first real order is PTN-48600. */
const ORDER_COUNTER_START = 48599;

export async function d1AllocateOrderId(db: D1DatabaseLike): Promise<string> {
  await ensureStripeCheckoutSchema(db);
  await db.prepare('INSERT OR IGNORE INTO storefront_order_counter (id, next_id) VALUES (1, ?)').bind(ORDER_COUNTER_START).run();
  const row = await db
    .prepare('UPDATE storefront_order_counter SET next_id = next_id + 1 WHERE id = 1 RETURNING next_id')
    .first<{ next_id: number }>();
  if (!row || typeof row.next_id !== 'number') throw new Error('Could not allocate an order id.');
  return `PTN-${row.next_id}`;
}

export async function d1SaveOrder(db: D1DatabaseLike, order: D1OrderLike): Promise<void> {
  await ensureStripeCheckoutSchema(db);
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO storefront_orders (id, email, provider_reference, placed_date, record_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET email = excluded.email, provider_reference = excluded.provider_reference,
         record_json = excluded.record_json, updated_at = excluded.updated_at`
    )
    .bind(order.id, order.email.trim().toLowerCase(), order.providerReference ?? null, order.placedDate, JSON.stringify(order), now, now)
    .run();
}

export async function d1GetOrder<T>(db: D1DatabaseLike, id: string): Promise<T | null> {
  await ensureStripeCheckoutSchema(db);
  const row = await db.prepare('SELECT record_json FROM storefront_orders WHERE id = ?').bind(id).first<{ record_json: string }>();
  return row ? (JSON.parse(row.record_json) as T) : null;
}

export async function d1FindOrderByProviderReference<T>(db: D1DatabaseLike, providerReference: string): Promise<T | null> {
  await ensureStripeCheckoutSchema(db);
  const row = await db
    .prepare('SELECT record_json FROM storefront_orders WHERE provider_reference = ?')
    .bind(providerReference)
    .first<{ record_json: string }>();
  return row ? (JSON.parse(row.record_json) as T) : null;
}

export async function d1ListOrders<T>(db: D1DatabaseLike): Promise<T[]> {
  await ensureStripeCheckoutSchema(db);
  const result = await db.prepare('SELECT record_json FROM storefront_orders ORDER BY created_at ASC').all<{ record_json: string }>();
  return result.results.map((row) => JSON.parse(row.record_json) as T);
}
