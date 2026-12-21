-- Additive migration: buyer (customer) accounts and one-time auth tokens on Cloudflare D1 (BOOKING_DB).
-- Creates NEW tables only. Does not alter or drop any existing table.
-- Lets buyer registration, password login, Google OAuth, email verification, and
-- magic links persist without Upstash Redis.
-- The app also runs these statements lazily (CREATE TABLE IF NOT EXISTS) on first use.

-- One row per buyer account, keyed by normalized (trimmed, lowercase) email.
-- password_hash is '' for accounts created via Google/email-link sign-in;
-- password login always fails closed on an empty hash.
CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  auth_provider TEXT CHECK (auth_provider IS NULL OR auth_provider IN ('google', 'apple', 'microsoft', 'email')),
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS customer_accounts_created_at_idx
  ON customer_accounts(created_at);

-- Single-use email-verification and magic-link tokens. Only the SHA-256 hex of
-- the token is stored, so a database read never yields a usable link.
CREATE TABLE IF NOT EXISTS customer_auth_tokens (
  token_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('email_verification', 'magic_link')),
  email TEXT NOT NULL,
  name TEXT,
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS customer_auth_tokens_email_kind_idx
  ON customer_auth_tokens(email, kind);

CREATE INDEX IF NOT EXISTS customer_auth_tokens_expires_at_idx
  ON customer_auth_tokens(expires_at);
