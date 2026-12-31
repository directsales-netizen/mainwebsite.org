-- Additive migration: PayPal monthly membership subscriptions.
-- Creates a NEW table only. One-time plan requests stay in manual_purchases.

CREATE TABLE IF NOT EXISTS paypal_subscriptions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  record_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS paypal_subscriptions_created_at_idx
  ON paypal_subscriptions(created_at DESC);
