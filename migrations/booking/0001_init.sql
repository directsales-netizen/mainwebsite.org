CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  reference_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  format TEXT NOT NULL,
  topic TEXT NOT NULL,
  duration_minutes INTEGER,
  scheduled_start_utc TEXT,
  scheduled_start_et TEXT,
  scheduled_end_utc TEXT,
  preferred_response_window TEXT,
  details TEXT,
  notes TEXT,
  status TEXT NOT NULL,
  meet_link TEXT,
  owner_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_slot
  ON bookings(scheduled_start_utc)
  WHERE scheduled_start_utc IS NOT NULL AND status IN ('pending', 'confirmed');

CREATE TABLE IF NOT EXISTS availability (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL
);
