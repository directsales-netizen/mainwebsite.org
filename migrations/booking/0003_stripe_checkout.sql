-- Additive migration for live Stripe Checkout on Cloudflare D1 (BOOKING_DB = premium-technoir-booking-preview).
-- Creates NEW tables only. Does not alter or drop bookings, booking_* or quote_requests.
-- The app also runs these statements lazily (CREATE TABLE IF NOT EXISTS) on first use.

CREATE TABLE IF NOT EXISTS stripe_pending_checkouts (
  provider_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS stripe_processed_events (
  event_id TEXT PRIMARY KEY,
  processed_at TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS storefront_orders (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  provider_reference TEXT,
  placed_date TEXT NOT NULL,
  record_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS storefront_orders_provider_reference_idx
  ON storefront_orders(provider_reference) WHERE provider_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS storefront_orders_email_idx ON storefront_orders(email);

CREATE TABLE IF NOT EXISTS storefront_order_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  next_id INTEGER NOT NULL
);
