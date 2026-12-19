import type { BookingRecord } from './types';

const EXPORT_FIELDS = [
  'reference_id',
  'name',
  'email',
  'phone',
  'format',
  'topic',
  'scheduled_start_et',
  'status',
  'notes',
  'created_at',
] as const;

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function bookingExportRows(bookings: BookingRecord[]): Record<(typeof EXPORT_FIELDS)[number], string>[] {
  return bookings.map((booking) => ({
    reference_id: booking.referenceId,
    name: booking.name,
    email: booking.email,
    phone: booking.phone ?? '',
    format: booking.format,
    topic: booking.topic,
    scheduled_start_et: booking.scheduledStartEt ?? '',
    status: booking.status,
    notes: booking.notes ?? booking.details ?? '',
    created_at: booking.createdAt,
  }));
}

export function bookingsToJson(bookings: BookingRecord[]): string {
  return JSON.stringify(bookingExportRows(bookings), null, 2);
}

export function bookingsToCsv(bookings: BookingRecord[]): string {
  const rows = bookingExportRows(bookings);
  const header = EXPORT_FIELDS.join(',');
  const lines = rows.map((row) => EXPORT_FIELDS.map((field) => csvEscape(row[field])).join(','));
  return [header, ...lines].join('\n');
}
