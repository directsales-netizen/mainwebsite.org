-- Additive migration: manual plan purchase requests on D1 (BOOKING_DB).
-- Creates a NEW table only. Payments are recorded by an admin after a
-- PayPal invoice or Zelle payment is received.

CREATE TABLE IF NOT EXISTS manual_purchases (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  record_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS manual_purchases_created_at_idx
  ON manual_purchases(created_at DESC);

CREATE INDEX IF NOT EXISTS manual_purchases_status_idx
  ON manual_purchases(status);
