import { memoryFallbackAllowed } from '@/lib/durable/errors';
import {
  d1GetAvailability,
  d1GetBookingById,
  d1GetBookingByReference,
  d1InsertBooking,
  d1ListBookings,
  d1SetAvailability,
  d1UpdateBooking,
  type D1DatabaseLike,
} from './d1Store';
import {
  memoryGetAvailability,
  memoryGetBookingById,
  memoryGetBookingByReference,
  memoryInsertBooking,
  memoryListBookings,
  memorySetAvailability,
  memoryUpdateBooking,
} from './memoryStore';
import type { AvailabilityConfig, BookingRecord } from './types';

async function getD1(): Promise<D1DatabaseLike | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    const db = (context.env as { BOOKING_DB?: D1DatabaseLike }).BOOKING_DB;
    return db ?? null;
  } catch {
    return null;
  }
}

function memoryStoreEnabled(): boolean {
  return process.env.BOOKING_STORE === 'memory' || memoryFallbackAllowed() || process.env.NODE_ENV === 'test';
}

export async function listBookings(): Promise<BookingRecord[]> {
  const db = await getD1();
  if (db) return d1ListBookings(db);
  if (memoryStoreEnabled()) return memoryListBookings();
  throw new Error('Booking storage is not configured.');
}

export async function getBookingByReference(referenceId: string): Promise<BookingRecord | null> {
  const db = await getD1();
  if (db) return d1GetBookingByReference(db, referenceId);
  if (memoryStoreEnabled()) return memoryGetBookingByReference(referenceId);
  throw new Error('Booking storage is not configured.');
}

export async function getBookingById(id: string): Promise<BookingRecord | null> {
  const db = await getD1();
  if (db) return d1GetBookingById(db, id);
  if (memoryStoreEnabled()) return memoryGetBookingById(id);
  throw new Error('Booking storage is not configured.');
}

export async function insertBooking(booking: BookingRecord): Promise<BookingRecord> {
  const db = await getD1();
  if (db) return d1InsertBooking(db, booking);
  if (memoryStoreEnabled()) return memoryInsertBooking(booking);
  throw new Error('Booking storage is not configured.');
}

export async function updateBooking(id: string, patch: Partial<BookingRecord>): Promise<BookingRecord | null> {
  const db = await getD1();
  if (db) return d1UpdateBooking(db, id, patch);
  if (memoryStoreEnabled()) return memoryUpdateBooking(id, patch);
  throw new Error('Booking storage is not configured.');
}

export async function getAvailability(): Promise<AvailabilityConfig> {
  const db = await getD1();
  if (db) return d1GetAvailability(db);
  if (memoryStoreEnabled()) return memoryGetAvailability();
  throw new Error('Booking storage is not configured.');
}

export async function setAvailability(config: AvailabilityConfig): Promise<AvailabilityConfig> {
  const db = await getD1();
  if (db) return d1SetAvailability(db, config);
  if (memoryStoreEnabled()) return memorySetAvailability(config);
  throw new Error('Booking storage is not configured.');
}
