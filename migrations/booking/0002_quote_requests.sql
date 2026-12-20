CREATE TABLE IF NOT EXISTS quote_requests (
  id TEXT PRIMARY KEY,
  reference_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  notes TEXT,
  items_json TEXT NOT NULL,
  subtotal_cents INTEGER NOT NULL,
  message TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '/api/quote',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS quote_requests_created_at_idx
  ON quote_requests(created_at DESC);
