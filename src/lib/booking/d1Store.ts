import { DEFAULT_AVAILABILITY } from './defaults';
import type { AvailabilityConfig, BookingRecord } from './types';

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
  exec?(query: string): Promise<unknown>;
}

interface BookingRow {
  id: string;
  reference_id: string;
  name: string;
  email: string;
  phone: string | null;
  format: BookingRecord['format'];
  topic: BookingRecord['topic'];
  duration_minutes: number | null;
  scheduled_start_utc: string | null;
  scheduled_start_et: string | null;
  scheduled_end_utc: string | null;
  preferred_response_window: string | null;
  details: string | null;
  notes: string | null;
  status: BookingRecord['status'];
  meet_link: string | null;
  owner_note: string | null;
  created_at: string;
  updated_at: string;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS bookings (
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
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_slot
    ON bookings(scheduled_start_utc)
    WHERE scheduled_start_utc IS NOT NULL AND status IN ('pending', 'confirmed')`,
  `CREATE TABLE IF NOT EXISTS availability (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    json TEXT NOT NULL
  )`,
];

function rowToBooking(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    referenceId: row.reference_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    format: row.format,
    topic: row.topic,
    durationMinutes: row.duration_minutes,
    scheduledStartUtc: row.scheduled_start_utc,
    scheduledStartEt: row.scheduled_start_et,
    scheduledEndUtc: row.scheduled_end_utc,
    preferredResponseWindow: row.preferred_response_window,
    details: row.details,
    notes: row.notes,
    status: row.status,
    meetLink: row.meet_link,
    ownerNote: row.owner_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function ensureD1Schema(db: D1DatabaseLike): Promise<void> {
  for (const statement of SCHEMA_STATEMENTS) {
    await db.prepare(statement).run();
  }
}

export async function d1ListBookings(db: D1DatabaseLike): Promise<BookingRecord[]> {
  await ensureD1Schema(db);
  const result = await db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all<BookingRow>();
  return result.results.map(rowToBooking);
}

export async function d1GetBookingByReference(db: D1DatabaseLike, referenceId: string): Promise<BookingRecord | null> {
  await ensureD1Schema(db);
  const row = await db.prepare('SELECT * FROM bookings WHERE reference_id = ?').bind(referenceId).first<BookingRow>();
  return row ? rowToBooking(row) : null;
}

export async function d1GetBookingById(db: D1DatabaseLike, id: string): Promise<BookingRecord | null> {
  await ensureD1Schema(db);
  const row = await db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first<BookingRow>();
  return row ? rowToBooking(row) : null;
}

export async function d1InsertBooking(db: D1DatabaseLike, booking: BookingRecord): Promise<BookingRecord> {
  await ensureD1Schema(db);
  try {
    await db
      .prepare(
        `INSERT INTO bookings (
          id, reference_id, name, email, phone, format, topic, duration_minutes,
          scheduled_start_utc, scheduled_start_et, scheduled_end_utc, preferred_response_window,
          details, notes, status, meet_link, owner_note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        booking.id,
        booking.referenceId,
        booking.name,
        booking.email,
        booking.phone,
        booking.format,
        booking.topic,
        booking.durationMinutes,
        booking.scheduledStartUtc,
        booking.scheduledStartEt,
        booking.scheduledEndUtc,
        booking.preferredResponseWindow,
        booking.details,
        booking.notes,
        booking.status,
        booking.meetLink,
        booking.ownerNote,
        booking.createdAt,
        booking.updatedAt
      )
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE|constraint/i.test(message)) throw new Error('SLOT_TAKEN');
    throw error;
  }
  return booking;
}

export async function d1UpdateBooking(
  db: D1DatabaseLike,
  id: string,
  patch: Partial<BookingRecord>
): Promise<BookingRecord | null> {
  const current = await d1GetBookingById(db, id);
  if (!current) return null;
  const next: BookingRecord = { ...current, ...patch, updatedAt: new Date().toISOString() };
  await db
    .prepare(
      `UPDATE bookings SET
        status = ?, meet_link = ?, owner_note = ?, notes = ?, updated_at = ?
      WHERE id = ?`
    )
    .bind(next.status, next.meetLink, next.ownerNote, next.notes, next.updatedAt, id)
    .run();
  return next;
}

export async function d1GetAvailability(db: D1DatabaseLike): Promise<AvailabilityConfig> {
  await ensureD1Schema(db);
  const row = await db.prepare('SELECT json FROM availability WHERE id = 1').first<{ json: string }>();
  if (!row?.json) return structuredClone(DEFAULT_AVAILABILITY);
  try {
    return { ...structuredClone(DEFAULT_AVAILABILITY), ...(JSON.parse(row.json) as AvailabilityConfig) };
  } catch {
    return structuredClone(DEFAULT_AVAILABILITY);
  }
}

export async function d1SetAvailability(db: D1DatabaseLike, config: AvailabilityConfig): Promise<AvailabilityConfig> {
  await ensureD1Schema(db);
  await db
    .prepare('INSERT INTO availability (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json')
    .bind(JSON.stringify(config))
    .run();
  return config;
}
