-- Additive migration: customer accounts and email-verification tokens on Cloudflare D1 (BOOKING_DB).
-- Creates NEW tables only. Does not alter or drop any existing table.
-- The app also runs these statements lazily (CREATE TABLE IF NOT EXISTS) on first use.
-- Used when Upstash Redis is not configured on the Worker.

CREATE TABLE IF NOT EXISTS customer_accounts (
  email TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  auth_provider TEXT,
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL
);

-- Single-use verification tokens. Only the SHA-256 hex of the token is stored.
CREATE TABLE IF NOT EXISTS customer_email_verification_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS customer_email_verification_tokens_email_idx
  ON customer_email_verification_tokens(email, created_at);
