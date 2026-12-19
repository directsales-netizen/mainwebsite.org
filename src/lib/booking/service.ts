import { DEFAULT_AVAILABILITY } from './defaults';
import { generateSlotsForDate, isSlotBookable } from './slots';
import {
  getAvailability,
  getBookingById,
  getBookingByReference,
  insertBooking,
  listBookings,
  setAvailability,
  updateBooking,
} from './store';
import { formatEtStamp } from './timezone';
import type {
  AvailabilityConfig,
  BookingListFilters,
  BookingRecord,
  BookingStatus,
  CreateBookingInput,
  TimeSlot,
} from './types';
import { isSafeMeetLink } from './validation';
import { parseEtDate, parseHm } from './timezone';

function randomReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (const byte of bytes) suffix += alphabet[byte % alphabet.length];
  return `PTN-BK-${suffix}`;
}

export async function getPublicAvailability(date: string, durationMinutes: number): Promise<TimeSlot[]> {
  const [availability, bookings] = await Promise.all([getAvailability(), listBookings()]);
  return generateSlotsForDate(date, availability, bookings, durationMinutes);
}

export async function createBookingRequest(input: CreateBookingInput): Promise<BookingRecord> {
  const now = new Date().toISOString();
  let scheduledStartUtc: string | null = null;
  let scheduledEndUtc: string | null = null;
  let scheduledStartEt: string | null = null;
  let durationMinutes = input.durationMinutes ?? null;

  if (input.format === 'video' || input.format === 'phone') {
    const availability = await getAvailability();
    const bookings = await listBookings();
    durationMinutes = input.format === 'video' ? 30 : (input.durationMinutes ?? 30);
    const slot = isSlotBookable(input.date!, input.time!, availability, bookings, durationMinutes);
    if (!slot.ok) {
      throw new Error(slot.error);
    }
    scheduledStartUtc = slot.startUtc;
    scheduledEndUtc = slot.endUtc;
    scheduledStartEt = formatEtStamp(slot.startUtc);
  }

  const booking: BookingRecord = {
    id: crypto.randomUUID(),
    referenceId: randomReference(),
    name: input.name,
    email: input.email,
    phone: input.phone ?? null,
    format: input.format,
    topic: input.topic,
    durationMinutes,
    scheduledStartUtc,
    scheduledStartEt,
    scheduledEndUtc,
    preferredResponseWindow: input.preferredResponseWindow ?? null,
    details: input.details ?? null,
    notes: input.notes ?? null,
    status: 'pending',
    meetLink: null,
    ownerNote: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    return await insertBooking(booking);
  } catch (error) {
    if (error instanceof Error && error.message === 'SLOT_TAKEN') {
      throw new Error('That time is no longer available.');
    }
    throw error;
  }
}

export async function getBookingForClient(referenceId: string): Promise<BookingRecord | null> {
  return getBookingByReference(referenceId);
}

export async function listBookingsForOwner(filters: BookingListFilters = {}): Promise<BookingRecord[]> {
  const bookings = await listBookings();
  const query = filters.query?.trim().toLowerCase() ?? '';
  return bookings.filter((booking) => {
    if (filters.status && filters.status !== 'all' && booking.status !== filters.status) return false;
    if (filters.format && filters.format !== 'all' && booking.format !== filters.format) return false;
    if (!query) return true;
    const haystack = [
      booking.referenceId,
      booking.name,
      booking.email,
      booking.phone ?? '',
      booking.topic,
      booking.format,
      booking.status,
      booking.notes ?? '',
      booking.details ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

export async function reviewBooking(
  id: string,
  action: 'confirm' | 'decline' | 'complete',
  extras: { meetLink?: string; ownerNote?: string } = {}
): Promise<BookingRecord> {
  const booking = await getBookingById(id);
  if (!booking) throw new Error('Booking not found.');

  let status: BookingStatus = booking.status;
  if (action === 'confirm') {
    if (booking.status !== 'pending') throw new Error('Only pending requests can be confirmed.');
    status = 'confirmed';
  } else if (action === 'decline') {
    if (booking.status !== 'pending' && booking.status !== 'confirmed') {
      throw new Error('Only pending or confirmed requests can be declined.');
    }
    status = 'declined';
  } else {
    if (booking.status !== 'confirmed') throw new Error('Only confirmed requests can be marked completed.');
    status = 'completed';
  }

  let meetLink = booking.meetLink;
  if (extras.meetLink !== undefined) {
    const trimmed = extras.meetLink.trim();
    if (trimmed && !isSafeMeetLink(trimmed)) {
      throw new Error('Enter a valid https://meet.google.com link.');
    }
    meetLink = trimmed || null;
  }

  const updated = await updateBooking(id, {
    status,
    meetLink,
    ownerNote: extras.ownerNote?.trim() ? extras.ownerNote.trim() : booking.ownerNote,
  });
  if (!updated) throw new Error('Booking not found.');
  return updated;
}

export async function readAvailability(): Promise<AvailabilityConfig> {
  return getAvailability();
}

export async function updateAvailability(raw: unknown): Promise<AvailabilityConfig> {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid availability.');
  const body = raw as Partial<AvailabilityConfig>;
  const weeklyHours = Array.isArray(body.weeklyHours) ? body.weeklyHours : DEFAULT_AVAILABILITY.weeklyHours;
  if (weeklyHours.length !== 7) throw new Error('Weekly hours must include all seven days.');

  const normalized = weeklyHours.map((entry, index) => {
    const weekday = typeof entry.weekday === 'number' ? entry.weekday : index;
    const start = typeof entry.start === 'string' ? entry.start : '09:00';
    const end = typeof entry.end === 'string' ? entry.end : '17:00';
    if (!parseHm(start) || !parseHm(end) || start >= end) {
      throw new Error('Each enabled day needs a valid start time before the end time.');
    }
    return {
      weekday,
      enabled: Boolean(entry.enabled),
      start,
      end,
    };
  });

  const blockedDates = Array.isArray(body.blockedDates)
    ? [...new Set(body.blockedDates.filter((value): value is string => typeof value === 'string' && Boolean(parseEtDate(value))))]
    : [];

  const slotMinutes = body.slotMinutes === 15 || body.slotMinutes === 30 ? body.slotMinutes : 30;

  return setAvailability({
    timezone: 'America/New_York',
    slotMinutes,
    weeklyHours: normalized,
    blockedDates: blockedDates.sort(),
  });
}
