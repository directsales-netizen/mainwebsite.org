import { globalSingleton } from '@/lib/globalStore';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import { getCheckoutD1 } from '@/lib/checkout/d1CheckoutStore';
import type { MembershipTierId } from '@/lib/memberships/plans';

export type MembershipStatus = 'active' | 'cancelled' | 'payment_failed';

export interface MembershipSubscription {
  id: string;
  tier: MembershipTierId;
  email: string;
  status: MembershipStatus;
  requestId?: string;
  createdAt: string;
  updatedAt: string;
}

const MEMORY = globalSingleton('membershipSubscriptions', (): MembershipSubscription[] => []);

export const MEMBERSHIP_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS paypal_subscriptions (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    tier TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    record_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS paypal_subscriptions_created_at_idx
    ON paypal_subscriptions(created_at DESC)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureMembershipSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of MEMBERSHIP_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

async function d1Save(db: D1DatabaseLike, subscription: MembershipSubscription): Promise<void> {
  await ensureMembershipSchema(db);
  await db
    .prepare(
      `INSERT INTO paypal_subscriptions (id, email, tier, status, created_at, updated_at, record_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET email = excluded.email, tier = excluded.tier, status = excluded.status,
         updated_at = excluded.updated_at, record_json = excluded.record_json`
    )
    .bind(
      subscription.id,
      subscription.email,
      subscription.tier,
      subscription.status,
      subscription.createdAt,
      subscription.updatedAt,
      JSON.stringify(subscription)
    )
    .run();
}

export async function getMembershipSubscription(id: string): Promise<MembershipSubscription | null> {
  const db = await getCheckoutD1();
  if (db) {
    await ensureMembershipSchema(db);
    const row = await db
      .prepare('SELECT record_json FROM paypal_subscriptions WHERE id = ?')
      .bind(id)
      .first<{ record_json: string }>();
    return row ? (JSON.parse(row.record_json) as MembershipSubscription) : null;
  }
  return MEMORY.find((subscription) => subscription.id === id) ?? null;
}

export async function saveMembershipSubscription(subscription: MembershipSubscription): Promise<MembershipSubscription> {
  const db = await getCheckoutD1();
  if (db) {
    await d1Save(db, subscription);
    return subscription;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Memberships');
  }
  const index = MEMORY.findIndex((item) => item.id === subscription.id);
  if (index >= 0) MEMORY[index] = subscription;
  else MEMORY.unshift(subscription);
  return subscription;
}

export async function updateMembershipStatus(id: string, status: MembershipStatus): Promise<MembershipSubscription | null> {
  const existing = await getMembershipSubscription(id);
  if (!existing) return null;
  const updated = { ...existing, status, updatedAt: new Date().toISOString() };
  return saveMembershipSubscription(updated);
}
