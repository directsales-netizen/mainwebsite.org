/**
 * D1 (BOOKING_DB) storage for the admin "Forgot password" flow.
 *
 * - admin_credentials: password-hash override for the single env-var admin
 *   account (ADMIN_EMAIL). Takes precedence over ADMIN_PASSWORD_HASH.
 * - admin_password_reset_tokens: single-use reset tokens, stored only as
 *   SHA-256 hex, with a 15-minute expiry.
 *
 * Raw tokens and password hashes are never logged by this module.
 */

import type { D1DatabaseLike } from '@/lib/booking/d1Store';

export const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

export const ADMIN_PASSWORD_RESET_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admin_credentials (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS admin_password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_at INTEGER NOT NULL,
  request_ip TEXT
)`,
  `CREATE INDEX IF NOT EXISTS admin_password_reset_tokens_email_idx
  ON admin_password_reset_tokens(email)`,
  `CREATE INDEX IF NOT EXISTS admin_password_reset_tokens_created_at_idx
  ON admin_password_reset_tokens(created_at)`,
];

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureAdminPasswordResetSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  for (const statement of ADMIN_PASSWORD_RESET_SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
  initializedDbs.add(db);
}

/** Returns the BOOKING_DB binding, or null when D1 isn't available (local dev / unit tests). */
export async function getAdminResetD1(): Promise<D1DatabaseLike | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    const db = (context.env as { BOOKING_DB?: D1DatabaseLike }).BOOKING_DB;
    return db ?? null;
  } catch {
    return null;
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function configuredAdminEmail(): string | null {
  const adminEmail = process.env.ADMIN_EMAIL;
  const normalized = adminEmail ? normalizeEmail(adminEmail) : '';
  return normalized || null;
}

/** 32 random bytes, base64url-encoded (43 chars, URL-safe). */
export function generateResetToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isWellFormedResetToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export async function hashResetToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function changesOf(result: unknown): number {
  const meta = (result as { meta?: { changes?: number } } | null)?.meta;
  return typeof meta?.changes === 'number' ? meta.changes : 0;
}

/** Stored override hash for a normalized email, or null when no override exists. */
export async function d1GetAdminPasswordOverride(db: D1DatabaseLike, email: string): Promise<string | null> {
  await ensureAdminPasswordResetSchema(db);
  const row = await db
    .prepare('SELECT password_hash FROM admin_credentials WHERE email = ?')
    .bind(normalizeEmail(email))
    .first<{ password_hash: string }>();
  return row?.password_hash ?? null;
}

export async function d1InsertResetToken(
  db: D1DatabaseLike,
  input: { tokenHash: string; email: string; createdAt: number; expiresAt: number; requestIp: string | null }
): Promise<void> {
  await ensureAdminPasswordResetSchema(db);
  await db
    .prepare(
      'INSERT INTO admin_password_reset_tokens (token_hash, email, expires_at, used_at, created_at, request_ip) VALUES (?, ?, ?, NULL, ?, ?)'
    )
    .bind(input.tokenHash, normalizeEmail(input.email), input.expiresAt, input.createdAt, input.requestIp)
    .run();
}

/** Counts reset tokens created at or after `sinceMs` (optionally for one request IP) — durable rate limiting. */
export async function d1CountRecentResetTokens(
  db: D1DatabaseLike,
  sinceMs: number,
  requestIp?: string | null
): Promise<number> {
  await ensureAdminPasswordResetSchema(db);
  const row =
    requestIp === undefined
      ? await db
          .prepare('SELECT COUNT(*) AS n FROM admin_password_reset_tokens WHERE created_at >= ?')
          .bind(sinceMs)
          .first<{ n: number }>()
      : await db
          .prepare('SELECT COUNT(*) AS n FROM admin_password_reset_tokens WHERE created_at >= ? AND request_ip IS ?')
          .bind(sinceMs, requestIp)
          .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

/** Marks a token used without changing credentials (e.g. when the email send failed, or token belongs to a stale admin email). */
export async function d1InvalidateResetToken(db: D1DatabaseLike, tokenHash: string, nowIso: string): Promise<void> {
  await db
    .prepare('UPDATE admin_password_reset_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL')
    .bind(nowIso, tokenHash)
    .run();
}

export type ResetTokenState = 'valid' | 'invalid';

/** Read-only check used to reject bad tokens before doing password work. */
export async function d1CheckResetToken(db: D1DatabaseLike, tokenHash: string, nowMs: number): Promise<{ state: ResetTokenState; email: string | null }> {
  await ensureAdminPasswordResetSchema(db);
  const row = await db
    .prepare('SELECT email, expires_at, used_at FROM admin_password_reset_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string; expires_at: number; used_at: string | null }>();
  if (!row || row.used_at !== null || Number(row.expires_at) <= nowMs) return { state: 'invalid', email: null };
  return { state: 'valid', email: row.email };
}

/**
 * Single-use consumption with a `used_at IS NULL` guard: exactly one caller can
 * flip the token to used. Returns the token's email on success, null if the
 * token is unknown, already used, or expired.
 */
export async function d1ConsumeResetToken(db: D1DatabaseLike, tokenHash: string, nowMs: number): Promise<string | null> {
  await ensureAdminPasswordResetSchema(db);
  const result = await db
    .prepare(
      'UPDATE admin_password_reset_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?'
    )
    .bind(new Date(nowMs).toISOString(), tokenHash, nowMs)
    .run();
  if (changesOf(result) !== 1) return null;
  const row = await db
    .prepare('SELECT email FROM admin_password_reset_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string }>();
  return row?.email ?? null;
}

/** Invalidates every other unused reset token for the email. */
export async function d1InvalidateOtherResetTokens(db: D1DatabaseLike, email: string, exceptTokenHash: string, nowIso: string): Promise<void> {
  await db
    .prepare('UPDATE admin_password_reset_tokens SET used_at = ? WHERE email = ? AND used_at IS NULL AND token_hash != ?')
    .bind(nowIso, normalizeEmail(email), exceptTokenHash)
    .run();
}

export async function d1UpsertAdminPasswordHash(db: D1DatabaseLike, email: string, passwordHash: string, nowIso: string): Promise<void> {
  await ensureAdminPasswordResetSchema(db);
  await db
    .prepare(
      `INSERT INTO admin_credentials (email, password_hash, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, updated_at = excluded.updated_at`
    )
    .bind(normalizeEmail(email), passwordHash, nowIso)
    .run();
}

/** Opportunistic cleanup of tokens older than 24 hours. */
export async function d1PurgeOldResetTokens(db: D1DatabaseLike, nowMs: number): Promise<void> {
  await db
    .prepare('DELETE FROM admin_password_reset_tokens WHERE created_at < ?')
    .bind(nowMs - 24 * 60 * 60 * 1000)
    .run();
}
