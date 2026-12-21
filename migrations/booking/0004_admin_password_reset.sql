-- Additive migration: admin "Forgot password" reset flow on Cloudflare D1 (BOOKING_DB).
-- Creates NEW tables only. Does not alter or drop any existing table.
-- The app also runs these statements lazily (CREATE TABLE IF NOT EXISTS) on first use.

-- Password hash override for the single env-var admin account (ADMIN_EMAIL).
-- When a row exists for ADMIN_EMAIL it takes precedence over ADMIN_PASSWORD_HASH.
CREATE TABLE IF NOT EXISTS admin_credentials (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Single-use password reset tokens. Only the SHA-256 hex of the token is stored.
CREATE TABLE IF NOT EXISTS admin_password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_at INTEGER NOT NULL,
  request_ip TEXT
);

CREATE INDEX IF NOT EXISTS admin_password_reset_tokens_email_idx
  ON admin_password_reset_tokens(email);

CREATE INDEX IF NOT EXISTS admin_password_reset_tokens_created_at_idx
  ON admin_password_reset_tokens(created_at);
