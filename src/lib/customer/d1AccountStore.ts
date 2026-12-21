/**
 * D1 (BOOKING_DB) storage for customer accounts and email-verification tokens.
 *
 * Used on the Cloudflare Worker when Redis isn't configured. Workers isolates
 * don't share memory, so an in-memory account or token written by the sign-up
 * request is usually invisible to the request that opens the verification
 * link. Only new tables are created; nothing existing is altered.
 *
 * Verification tokens are stored only as SHA-256 hex and are single use.
 */

import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import type { CustomerAccount, CustomerAuthProvider } from '@/types/customer';

export const CUSTOMER_ACCOUNT_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS customer_accounts (
  email TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  auth_provider TEXT,
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS customer_email_verification_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_at INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS customer_email_verification_tokens_email_idx
  ON customer_email_verification_tokens(email, created_at)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureCustomerAccountSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of CUSTOMER_ACCOUNT_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

/** Test hook: lets unit tests inject a D1-compatible database. */
let testDb: D1DatabaseLike | null | undefined;
export function setCustomerD1ForTests(db: D1DatabaseLike | null | undefined): void {
  testDb = db;
}

/** Returns the BOOKING_DB binding on the Worker, or null outside it (next dev, tests). */
export async function getCustomerD1(): Promise<D1DatabaseLike | null> {
  if (testDb !== undefined) return testDb;
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    return (context.env as { BOOKING_DB?: D1DatabaseLike }).BOOKING_DB ?? null;
  } catch {
    return null;
  }
}

interface AccountRow {
  email: string;
  id: string;
  password_hash: string;
  name: string;
  email_verified: number;
  auth_provider: string | null;
  stripe_customer_id: string | null;
  created_at: string;
}

function rowToAccount(row: AccountRow): CustomerAccount {
  const account: CustomerAccount = {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    name: row.name,
    emailVerified: Number(row.email_verified) === 1,
    createdAt: row.created_at,
  };
  if (row.auth_provider) account.authProvider = row.auth_provider as CustomerAuthProvider;
  if (row.stripe_customer_id) account.stripeCustomerId = row.stripe_customer_id;
  return account;
}

function changesOf(result: unknown): number {
  const meta = (result as { meta?: { changes?: number } } | null)?.meta;
  return typeof meta?.changes === 'number' ? meta.changes : 0;
}

export async function d1ReadCustomerAccount(db: D1DatabaseLike, email: string): Promise<CustomerAccount | null> {
  await ensureCustomerAccountSchema(db);
  const row = await db.prepare('SELECT * FROM customer_accounts WHERE email = ?').bind(email).first<AccountRow>();
  return row ? rowToAccount(row) : null;
}

/** Inserts a new account. Returns false when the email is already taken (race-safe). */
export async function d1InsertCustomerAccount(db: D1DatabaseLike, account: CustomerAccount): Promise<boolean> {
  await ensureCustomerAccountSchema(db);
  const result = await db
    .prepare(
      `INSERT INTO customer_accounts (email, id, password_hash, name, email_verified, auth_provider, stripe_customer_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING`
    )
    .bind(
      account.email,
      account.id,
      account.passwordHash,
      account.name,
      account.emailVerified ? 1 : 0,
      account.authProvider ?? null,
      account.stripeCustomerId ?? null,
      account.createdAt
    )
    .run();
  return changesOf(result) === 1;
}

export async function d1UpdateCustomerAccount(db: D1DatabaseLike, account: CustomerAccount): Promise<void> {
  await ensureCustomerAccountSchema(db);
  await db
    .prepare(
      `UPDATE customer_accounts SET password_hash = ?, name = ?, email_verified = ?, auth_provider = ?, stripe_customer_id = ?
       WHERE email = ?`
    )
    .bind(
      account.passwordHash,
      account.name,
      account.emailVerified ? 1 : 0,
      account.authProvider ?? null,
      account.stripeCustomerId ?? null,
      account.email
    )
    .run();
}

export async function d1InsertVerificationToken(
  db: D1DatabaseLike,
  input: { tokenHash: string; email: string; createdAt: number; expiresAt: number }
): Promise<void> {
  await ensureCustomerAccountSchema(db);
  await db.prepare('DELETE FROM customer_email_verification_tokens WHERE expires_at <= ?').bind(input.createdAt).run();
  await db
    .prepare(
      'INSERT INTO customer_email_verification_tokens (token_hash, email, expires_at, used_at, created_at) VALUES (?, ?, ?, NULL, ?)'
    )
    .bind(input.tokenHash, input.email, input.expiresAt, input.createdAt)
    .run();
}

/** Number of verification tokens issued for an email since `sinceMs`, for durable resend limits. */
export async function d1CountRecentVerificationTokens(db: D1DatabaseLike, email: string, sinceMs: number): Promise<number> {
  await ensureCustomerAccountSchema(db);
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM customer_email_verification_tokens WHERE email = ? AND created_at >= ?')
    .bind(email, sinceMs)
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

/**
 * Single use: exactly one caller can flip `used_at`. Returns the token's email,
 * or null when the token is unknown, already used, or expired.
 */
export async function d1ConsumeVerificationToken(db: D1DatabaseLike, tokenHash: string, nowMs: number): Promise<string | null> {
  await ensureCustomerAccountSchema(db);
  const result = await db
    .prepare(
      'UPDATE customer_email_verification_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?'
    )
    .bind(new Date(nowMs).toISOString(), tokenHash, nowMs)
    .run();
  if (changesOf(result) !== 1) return null;
  const row = await db
    .prepare('SELECT email FROM customer_email_verification_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string }>();
  return row?.email ?? null;
}
