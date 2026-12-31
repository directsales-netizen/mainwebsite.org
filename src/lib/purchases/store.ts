import { globalSingleton } from '@/lib/globalStore';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import { getCheckoutD1 } from '@/lib/checkout/d1CheckoutStore';
import { formatPurchaseReference, type PreferredPaymentMethod } from '@/lib/purchases/plans';

export type ManualPurchaseStatus = 'pending payment' | 'invoice sent' | 'paid' | 'cancelled';

export interface ManualPurchase {
  id: string;
  name: string;
  businessName: string;
  email: string;
  phone: string;
  plan: string;
  amountCents?: number;
  paymentMethod: PreferredPaymentMethod;
  status: ManualPurchaseStatus;
  createdAt: string;
  updatedAt: string;
  paypalInvoiceNumber?: string;
  invoiceSentAt?: string;
  paidAt?: string;
  cancelledAt?: string;
}

export interface CreateManualPurchaseInput {
  name: string;
  businessName: string;
  email: string;
  phone: string;
  plan: string;
  amountCents: number;
  paymentMethod: PreferredPaymentMethod;
}

export interface PublicPurchaseSummary {
  id: string;
  plan: string;
  amountCents: number;
  status: ManualPurchaseStatus;
}

const MEMORY = globalSingleton('manualPurchases', (): ManualPurchase[] => []);
const MEMORY_COUNTERS = globalSingleton('purchaseReferenceCounters', (): Record<number, number> => ({}));

export const PURCHASE_REFERENCE_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS purchase_reference_counters (
    year INTEGER PRIMARY KEY,
    next_value INTEGER NOT NULL
  )`,
];

export const MANUAL_PURCHASE_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS manual_purchases (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    record_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS manual_purchases_created_at_idx
    ON manual_purchases(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS manual_purchases_status_idx
    ON manual_purchases(status)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureManualPurchaseSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of [...MANUAL_PURCHASE_SCHEMA_STATEMENTS, ...PURCHASE_REFERENCE_SCHEMA_STATEMENTS]) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

export async function d1SaveManualPurchase(db: D1DatabaseLike, purchase: ManualPurchase): Promise<void> {
  await ensureManualPurchaseSchema(db);
  await db
    .prepare(
      `INSERT INTO manual_purchases (id, email, status, created_at, updated_at, record_json)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET email = excluded.email, status = excluded.status,
         updated_at = excluded.updated_at, record_json = excluded.record_json`
    )
    .bind(purchase.id, purchase.email, purchase.status, purchase.createdAt, purchase.updatedAt, JSON.stringify(purchase))
    .run();
}

export async function d1ListManualPurchases(db: D1DatabaseLike): Promise<ManualPurchase[]> {
  await ensureManualPurchaseSchema(db);
  const { results } = await db
    .prepare('SELECT record_json FROM manual_purchases ORDER BY created_at DESC')
    .all<{ record_json: string }>();
  return results.map((row) => JSON.parse(row.record_json) as ManualPurchase);
}

export async function d1GetManualPurchase(db: D1DatabaseLike, id: string): Promise<ManualPurchase | null> {
  await ensureManualPurchaseSchema(db);
  const row = await db.prepare('SELECT record_json FROM manual_purchases WHERE id = ?').bind(id).first<{ record_json: string }>();
  return row ? (JSON.parse(row.record_json) as ManualPurchase) : null;
}

async function nextPurchaseReference(db: D1DatabaseLike | null, year: number): Promise<string> {
  if (db) {
    await ensureManualPurchaseSchema(db);
    const row = await db
      .prepare(
        `INSERT INTO purchase_reference_counters (year, next_value) VALUES (?, 1)
         ON CONFLICT(year) DO UPDATE SET next_value = next_value + 1
         RETURNING next_value`
      )
      .bind(year)
      .first<{ next_value: number }>();
    if (!row?.next_value) throw new Error('Unable to allocate a purchase reference.');
    return formatPurchaseReference(year, row.next_value);
  }
  const next = (MEMORY_COUNTERS[year] ?? 0) + 1;
  MEMORY_COUNTERS[year] = next;
  return formatPurchaseReference(year, next);
}

export async function createManualPurchase(input: CreateManualPurchaseInput): Promise<ManualPurchase> {
  const now = new Date();
  const db = await getCheckoutD1();
  const purchase: ManualPurchase = {
    id: await nextPurchaseReference(db, now.getUTCFullYear()),
    name: input.name,
    businessName: input.businessName,
    email: input.email.trim().toLowerCase(),
    phone: input.phone,
    plan: input.plan,
    amountCents: input.amountCents,
    paymentMethod: input.paymentMethod,
    status: 'pending payment',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  if (db) {
    await d1SaveManualPurchase(db, purchase);
    return purchase;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Purchases');
  }
  MEMORY.unshift(purchase);
  return purchase;
}

export async function listManualPurchases(): Promise<ManualPurchase[]> {
  const db = await getCheckoutD1();
  if (db) return d1ListManualPurchases(db);
  return [...MEMORY].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getManualPurchase(id: string): Promise<ManualPurchase | null> {
  const db = await getCheckoutD1();
  if (db) return d1GetManualPurchase(db, id);
  return MEMORY.find((purchase) => purchase.id === id) ?? null;
}

async function persistPurchase(updated: ManualPurchase): Promise<ManualPurchase> {
  const db = await getCheckoutD1();
  if (db) {
    await d1SaveManualPurchase(db, updated);
    return updated;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Purchases');
  }
  const index = MEMORY.findIndex((purchase) => purchase.id === updated.id);
  if (index >= 0) MEMORY[index] = updated;
  return updated;
}

export function toPublicPurchaseSummary(purchase: ManualPurchase): PublicPurchaseSummary {
  return {
    id: purchase.id,
    plan: purchase.plan,
    amountCents: purchase.amountCents ?? 0,
    status: purchase.status,
  };
}

export async function markManualPurchaseInvoiceSent(id: string, paypalInvoiceNumber: string): Promise<ManualPurchase | null> {
  const existing = await getManualPurchase(id);
  if (!existing) return null;
  if (existing.status !== 'pending payment') return existing;

  const now = new Date().toISOString();
  return persistPurchase({
    ...existing,
    status: 'invoice sent',
    paypalInvoiceNumber,
    invoiceSentAt: now,
    updatedAt: now,
  });
}

export async function updateManualPurchaseStatus(
  id: string,
  status: 'paid' | 'cancelled'
): Promise<ManualPurchase | null> {
  const existing = await getManualPurchase(id);
  if (!existing) return null;
  if (existing.status === 'paid' || existing.status === 'cancelled') return existing;
  if (status === 'paid' && existing.status !== 'invoice sent') return existing;

  const now = new Date().toISOString();
  const updated: ManualPurchase = {
    ...existing,
    status,
    updatedAt: now,
    paidAt: status === 'paid' ? now : existing.paidAt,
    cancelledAt: status === 'cancelled' ? now : existing.cancelledAt,
  };

  return persistPurchase(updated);
}
