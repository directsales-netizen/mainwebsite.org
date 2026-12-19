import type { AvailabilityConfig, BookingRecord, TimeSlot } from './types';
import {
  addMinutesIso,
  addMinutesToHm,
  compareHm,
  etWallTimeToUtc,
  formatEtTime,
  weekdayForEtDate,
} from './timezone';

const ACTIVE_STATUSES = new Set(['pending', 'confirmed']);

export function occupiedSlotStarts(bookings: BookingRecord[]): Set<string> {
  const occupied = new Set<string>();
  for (const booking of bookings) {
    if (!booking.scheduledStartUtc) continue;
    if (!ACTIVE_STATUSES.has(booking.status)) continue;
    occupied.add(booking.scheduledStartUtc);
  }
  return occupied;
}

export function generateSlotsForDate(
  dateKey: string,
  availability: AvailabilityConfig,
  bookings: BookingRecord[],
  durationMinutes: number,
  now = new Date()
): TimeSlot[] {
  if (availability.blockedDates.includes(dateKey)) return [];
  const weekday = weekdayForEtDate(dateKey);
  if (weekday === null) return [];
  const hours = availability.weeklyHours.find((entry) => entry.weekday === weekday);
  if (!hours?.enabled) return [];

  const occupied = occupiedSlotStarts(bookings);
  const slots: TimeSlot[] = [];
  let cursor = hours.start;
  const slotMinutes = availability.slotMinutes || 30;

  while (compareHm(cursor, hours.end) < 0) {
    const slotEndHm = addMinutesToHm(cursor, slotMinutes);
    const durationEndHm = addMinutesToHm(cursor, durationMinutes);
    if (!slotEndHm || !durationEndHm) break;
    if (compareHm(durationEndHm, hours.end) > 0) break;

    const start = etWallTimeToUtc(dateKey, cursor);
    if (!start) break;
    const startUtc = start.toISOString();
    const endUtc = addMinutesIso(startUtc, durationMinutes);
    const inPast = start.getTime() <= now.getTime();
    slots.push({
      startUtc,
      endUtc,
      startEt: `${dateKey} ${cursor} Eastern Time`,
      label: formatEtTime(startUtc),
      available: !inPast && !occupied.has(startUtc),
    });

    const next = addMinutesToHm(cursor, slotMinutes);
    if (!next) break;
    cursor = next;
  }

  return slots;
}

export function isSlotBookable(
  dateKey: string,
  time: string,
  availability: AvailabilityConfig,
  bookings: BookingRecord[],
  durationMinutes: number,
  now = new Date()
): { ok: true; startUtc: string; endUtc: string; startEt: string } | { ok: false; error: string } {
  const slots = generateSlotsForDate(dateKey, availability, bookings, durationMinutes, now);
  const start = etWallTimeToUtc(dateKey, time);
  if (!start) return { ok: false, error: 'Choose a valid date and time.' };
  const match = slots.find((slot) => slot.startUtc === start.toISOString());
  if (!match) return { ok: false, error: 'That time is outside available hours.' };
  if (!match.available) return { ok: false, error: 'That time is no longer available.' };
  return { ok: true, startUtc: match.startUtc, endUtc: match.endUtc, startEt: match.startEt };
}
