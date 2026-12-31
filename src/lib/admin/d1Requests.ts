import type { VisitorRequest } from '@/types/admin';
import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import { getCheckoutD1 } from '@/lib/checkout/d1CheckoutStore';

export const VISITOR_REQUESTS_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS visitor_requests (
    id TEXT PRIMARY KEY,
    email TEXT,
    created_at TEXT NOT NULL,
    record_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS visitor_requests_created_at_idx
    ON visitor_requests(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS visitor_requests_email_idx
    ON visitor_requests(email)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureVisitorRequestsSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of VISITOR_REQUESTS_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

export async function getVisitorRequestsD1(): Promise<D1DatabaseLike | null> {
  return getCheckoutD1();
}

export async function d1InsertVisitorRequest(db: D1DatabaseLike, request: VisitorRequest): Promise<void> {
  await ensureVisitorRequestsSchema(db);
  await db
    .prepare(
      `INSERT INTO visitor_requests (id, email, created_at, record_json) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET email = excluded.email, record_json = excluded.record_json`
    )
    .bind(request.id, request.email?.trim().toLowerCase() ?? null, request.createdAt, JSON.stringify(request))
    .run();
}

export async function d1ListVisitorRequests(db: D1DatabaseLike): Promise<VisitorRequest[]> {
  await ensureVisitorRequestsSchema(db);
  const { results } = await db
    .prepare('SELECT record_json FROM visitor_requests ORDER BY created_at DESC')
    .all<{ record_json: string }>();
  return results.map((row) => JSON.parse(row.record_json) as VisitorRequest);
}

export async function d1GetVisitorRequest(db: D1DatabaseLike, id: string): Promise<VisitorRequest | null> {
  await ensureVisitorRequestsSchema(db);
  const row = await db.prepare('SELECT record_json FROM visitor_requests WHERE id = ?').bind(id).first<{ record_json: string }>();
  return row ? (JSON.parse(row.record_json) as VisitorRequest) : null;
}

export async function d1ListVisitorRequestsByEmail(db: D1DatabaseLike, email: string): Promise<VisitorRequest[]> {
  await ensureVisitorRequestsSchema(db);
  const { results } = await db
    .prepare('SELECT record_json FROM visitor_requests WHERE email = ? ORDER BY created_at DESC')
    .bind(email.trim().toLowerCase())
    .all<{ record_json: string }>();
  return results.map((row) => JSON.parse(row.record_json) as VisitorRequest);
}

export async function d1NextVisitorRequestNumber(db: D1DatabaseLike): Promise<number> {
  await ensureVisitorRequestsSchema(db);
  const row = await db.prepare('SELECT COUNT(*) AS n FROM visitor_requests').first<{ n: number }>();
  return (row?.n ?? 0) + 1;
}
