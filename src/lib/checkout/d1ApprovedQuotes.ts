import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import type { ApprovedQuote } from '@/lib/checkout/approvedQuotes';
import { getCheckoutD1 } from '@/lib/checkout/d1CheckoutStore';

export const APPROVED_QUOTES_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS approved_quotes (
    reference TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    created_at TEXT NOT NULL,
    record_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS approved_quotes_created_at_idx
    ON approved_quotes(created_at DESC)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureApprovedQuotesSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of APPROVED_QUOTES_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

export async function getApprovedQuotesD1(): Promise<D1DatabaseLike | null> {
  return getCheckoutD1();
}

export async function d1SaveApprovedQuote(db: D1DatabaseLike, quote: ApprovedQuote): Promise<void> {
  await ensureApprovedQuotesSchema(db);
  await db
    .prepare(
      `INSERT INTO approved_quotes (reference, email, created_at, record_json) VALUES (?, ?, ?, ?)
       ON CONFLICT(reference) DO UPDATE SET email = excluded.email, record_json = excluded.record_json`
    )
    .bind(quote.reference, quote.email.trim().toLowerCase(), quote.createdAt, JSON.stringify(quote))
    .run();
}

export async function d1GetApprovedQuote(db: D1DatabaseLike, reference: string): Promise<ApprovedQuote | null> {
  await ensureApprovedQuotesSchema(db);
  const row = await db
    .prepare('SELECT record_json FROM approved_quotes WHERE reference = ?')
    .bind(reference.trim().toUpperCase())
    .first<{ record_json: string }>();
  return row ? (JSON.parse(row.record_json) as ApprovedQuote) : null;
}

export async function d1ListApprovedQuotes(db: D1DatabaseLike): Promise<ApprovedQuote[]> {
  await ensureApprovedQuotesSchema(db);
  const { results } = await db
    .prepare('SELECT record_json FROM approved_quotes ORDER BY created_at DESC')
    .all<{ record_json: string }>();
  return results.map((row) => JSON.parse(row.record_json) as ApprovedQuote);
}
