/**
 * D1 (BOOKING_DB) storage for buyer (customer) accounts and one-time auth
 * tokens (email verification, magic links).
 *
 * Mirrors src/lib/admin/passwordResetStore.ts: the BOOKING_DB binding is read
 * via getCloudflareContext({ async: true }), and the schema is created lazily
 * (CREATE TABLE IF NOT EXISTS) so the store works even before migration
 * migrations/booking/0005_customer_accounts.sql has been applied.
 *
 * Raw tokens and password hashes are never logged by this module.
 */

import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import type { CustomerAccount, CustomerAuthProvider } from '@/types/customer';

export const CUSTOMER_ACCOUNTS_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  auth_provider TEXT CHECK (auth_provider IS NULL OR auth_provider IN ('google', 'apple', 'microsoft', 'email')),
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS customer_accounts_created_at_idx
  ON customer_accounts(created_at)`,
  `CREATE TABLE IF NOT EXISTS customer_auth_tokens (
  token_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('email_verification', 'magic_link')),
  email TEXT NOT NULL,
  name TEXT,
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_at INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS customer_auth_tokens_email_kind_idx
  ON customer_auth_tokens(email, kind)`,
  `CREATE INDEX IF NOT EXISTS customer_auth_tokens_expires_at_idx
  ON customer_auth_tokens(expires_at)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureCustomerAccountsSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of CUSTOMER_ACCOUNTS_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

/** Returns the BOOKING_DB binding, or null when D1 isn't available (local dev / unit tests). */
export async function getCustomerD1(): Promise<D1DatabaseLike | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    const db = (context.env as { BOOKING_DB?: D1DatabaseLike }).BOOKING_DB;
    return db ?? null;
  } catch {
    return null;
  }
}

export function normalizeCustomerEmail(email: string): string {
  return email.trim().toLowerCase();
}

function changesOf(result: unknown): number {
  const meta = (result as { meta?: { changes?: number } } | null)?.meta;
  return typeof meta?.changes === 'number' ? meta.changes : 0;
}

interface CustomerAccountRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  email_verified: number;
  auth_provider: string | null;
  stripe_customer_id: string | null;
  created_at: string;
}

const ACCOUNT_COLUMNS = 'id, email, password_hash, name, email_verified, auth_provider, stripe_customer_id, created_at';

function rowToAccount(row: CustomerAccountRow): CustomerAccount {
  const account: CustomerAccount = {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash ?? '',
    name: row.name,
    emailVerified: Number(row.email_verified) === 1,
    createdAt: row.created_at,
  };
  if (row.auth_provider) account.authProvider = row.auth_provider as CustomerAuthProvider;
  if (row.stripe_customer_id) account.stripeCustomerId = row.stripe_customer_id;
  return account;
}

export async function d1ListCustomerAccounts(db: D1DatabaseLike, limit = 200): Promise<CustomerAccount[]> {
  await ensureCustomerAccountsSchema(db);
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const { results } = await db
    .prepare(`SELECT ${ACCOUNT_COLUMNS} FROM customer_accounts ORDER BY created_at DESC LIMIT ?`)
    .bind(safeLimit)
    .all<CustomerAccountRow>();
  return results.map(rowToAccount);
}

export async function d1FindCustomerAccountByEmail(db: D1DatabaseLike, email: string): Promise<CustomerAccount | null> {
  await ensureCustomerAccountsSchema(db);
  const row = await db
    .prepare(`SELECT ${ACCOUNT_COLUMNS} FROM customer_accounts WHERE email = ?`)
    .bind(normalizeCustomerEmail(email))
    .first<CustomerAccountRow>();
  return row ? rowToAccount(row) : null;
}

/**
 * Inserts a new account. Returns false (without changing the existing row) when
 * the email is already registered — the UNIQUE(email) constraint makes this
 * safe against concurrent registrations.
 */
export async function d1InsertCustomerAccount(db: D1DatabaseLike, account: CustomerAccount): Promise<boolean> {
  await ensureCustomerAccountsSchema(db);
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO customer_accounts (id, email, password_hash, name, email_verified, auth_provider, stripe_customer_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(email) DO NOTHING`
    )
    .bind(
      account.id,
      normalizeCustomerEmail(account.email),
      account.passwordHash,
      account.name,
      account.emailVerified ? 1 : 0,
      account.authProvider ?? null,
      account.stripeCustomerId ?? null,
      account.createdAt,
      now
    )
    .run();
  return changesOf(result) === 1;
}

export async function d1MarkEmailVerified(db: D1DatabaseLike, email: string): Promise<void> {
  await ensureCustomerAccountsSchema(db);
  await db
    .prepare('UPDATE customer_accounts SET email_verified = 1, updated_at = ? WHERE email = ? AND email_verified = 0')
    .bind(new Date().toISOString(), normalizeCustomerEmail(email))
    .run();
}

export async function d1SetStripeCustomerId(db: D1DatabaseLike, email: string, stripeCustomerId: string): Promise<void> {
  await ensureCustomerAccountsSchema(db);
  await db
    .prepare('UPDATE customer_accounts SET stripe_customer_id = ?, updated_at = ? WHERE email = ?')
    .bind(stripeCustomerId, new Date().toISOString(), normalizeCustomerEmail(email))
    .run();
}

// ---- One-time tokens ---------------------------------------------------------

export type CustomerTokenKind = 'email_verification' | 'magic_link';

export async function hashCustomerToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function d1InsertCustomerToken(
  db: D1DatabaseLike,
  input: { tokenHash: string; kind: CustomerTokenKind; email: string; name: string | null; createdAt: number; expiresAt: number }
): Promise<void> {
  await ensureCustomerAccountsSchema(db);
  await db
    .prepare(
      'INSERT INTO customer_auth_tokens (token_hash, kind, email, name, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)'
    )
    .bind(input.tokenHash, input.kind, normalizeCustomerEmail(input.email), input.name, input.expiresAt, input.createdAt)
    .run();
  // Opportunistic cleanup: drop tokens of this kind that expired over a day ago.
  await db
    .prepare('DELETE FROM customer_auth_tokens WHERE kind = ? AND expires_at < ?')
    .bind(input.kind, input.createdAt - 24 * 60 * 60 * 1000)
    .run();
}

/** Single-use consumption: exactly one caller can flip a token to used. */
export async function d1ConsumeCustomerToken(
  db: D1DatabaseLike,
  tokenHash: string,
  kind: CustomerTokenKind,
  nowMs: number
): Promise<{ email: string; name: string | null } | null> {
  await ensureCustomerAccountsSchema(db);
  const result = await db
    .prepare(
      'UPDATE customer_auth_tokens SET used_at = ? WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?'
    )
    .bind(new Date(nowMs).toISOString(), tokenHash, kind, nowMs)
    .run();
  if (changesOf(result) !== 1) return null;
  const row = await db
    .prepare('SELECT email, name FROM customer_auth_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string; name: string | null }>();
  return row ? { email: row.email, name: row.name } : null;
}
