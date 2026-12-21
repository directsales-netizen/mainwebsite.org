import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import type { D1QuoteStoreInput, QuoteLine } from './quote';

export interface QuoteRequestRecord {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string | null;
  notes: string | null;
  items: QuoteLine[];
  subtotalCents: number;
  message: string;
  source: string;
  status: string;
  createdAt: string;
}

interface QuoteRequestRow {
  id: string;
  reference_id: string;
  name: string;
  email: string;
  phone: string | null;
  notes: string | null;
  items_json: string;
  subtotal_cents: number;
  message: string;
  source: string;
  status: string;
  created_at: string;
}

const QUOTE_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS quote_requests (
    id TEXT PRIMARY KEY,
    reference_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    notes TEXT,
    items_json TEXT NOT NULL,
    subtotal_cents INTEGER NOT NULL,
    message TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT '/api/quote',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS quote_requests_created_at_idx
    ON quote_requests(created_at DESC)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureQuoteSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of QUOTE_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

export function buildQuoteReference(now = new Date(), randomSuffix?: string): string {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const suffix = (randomSuffix ?? crypto.randomUUID().replace(/-/g, '').slice(0, 6)).toUpperCase();
  return `QTE-${yyyy}${mm}${dd}-${suffix}`;
}

export async function getQuotesD1(): Promise<D1DatabaseLike | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    const env = context.env as { QUOTES_DB?: D1DatabaseLike; BOOKING_DB?: D1DatabaseLike };
    return env.QUOTES_DB ?? env.BOOKING_DB ?? null;
  } catch {
    return null;
  }
}

export async function d1InsertQuoteRequest(
  db: D1DatabaseLike,
  input: D1QuoteStoreInput,
  options: { now?: Date; id?: string; reference?: string } = {}
): Promise<QuoteRequestRecord> {
  await ensureQuoteSchema(db);
  const now = options.now ?? new Date();
  const id = options.id ?? crypto.randomUUID();
  const reference = options.reference ?? buildQuoteReference(now);
  const createdAt = now.toISOString();
  const source = input.source ?? '/api/quote';
  const status = 'pending';

  await db
    .prepare(
      `INSERT INTO quote_requests (
        id, reference_id, name, email, phone, notes, items_json,
        subtotal_cents, message, source, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      reference,
      input.name,
      input.email,
      input.phone ?? null,
      input.notes ?? null,
      JSON.stringify(input.items),
      input.subtotalCents,
      input.message,
      source,
      status,
      createdAt
    )
    .run();

  return {
    id,
    reference,
    name: input.name,
    email: input.email,
    phone: input.phone ?? null,
    notes: input.notes ?? null,
    items: input.items,
    subtotalCents: input.subtotalCents,
    message: input.message,
    source,
    status,
    createdAt,
  };
}

export async function d1ListQuoteRequests(db: D1DatabaseLike, limit = 50): Promise<QuoteRequestRecord[]> {
  await ensureQuoteSchema(db);
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const { results } = await db
    .prepare(
      `SELECT id, reference_id, name, email, phone, notes, items_json,
              subtotal_cents, message, source, status, created_at
       FROM quote_requests
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .bind(safeLimit)
    .all<QuoteRequestRow>();

  return results.map((row) => ({
    id: row.id,
    reference: row.reference_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    notes: row.notes,
    items: JSON.parse(row.items_json) as QuoteLine[],
    subtotalCents: row.subtotal_cents,
    message: row.message,
    source: row.source,
    status: row.status,
    createdAt: row.created_at,
  }));
}
