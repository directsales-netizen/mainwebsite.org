-- Additive migration: durable contact requests and approved quotes on D1.
-- Creates NEW tables only. Quote requests, customer accounts, and orders
-- already persist in earlier migrations. The app also creates these tables
-- lazily on first use.

CREATE TABLE IF NOT EXISTS visitor_requests (
  id TEXT PRIMARY KEY,
  email TEXT,
  created_at TEXT NOT NULL,
  record_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS visitor_requests_created_at_idx
  ON visitor_requests(created_at DESC);

CREATE INDEX IF NOT EXISTS visitor_requests_email_idx
  ON visitor_requests(email);

CREATE TABLE IF NOT EXISTS approved_quotes (
  reference TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  record_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS approved_quotes_created_at_idx
  ON approved_quotes(created_at DESC);
