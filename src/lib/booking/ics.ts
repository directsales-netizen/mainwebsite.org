import { FORMAT_LABELS, TOPIC_LABELS, type BookingRecord } from './types';
import { BOOKING_TIMEZONE } from './types';

function icsEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function toIcsUtc(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildBookingIcs(booking: BookingRecord): string {
  const start = booking.scheduledStartUtc ?? booking.createdAt;
  const end =
    booking.scheduledEndUtc ??
    new Date(new Date(start).getTime() + (booking.durationMinutes ?? 30) * 60_000).toISOString();
  const summary = `Premium TechNoir ${FORMAT_LABELS[booking.format]} (${booking.referenceId})`;
  const description = [
    `Reference: ${booking.referenceId}`,
    `Status: ${booking.status === 'pending' ? 'Pending Confirmation' : booking.status}`,
    `Topic: ${TOPIC_LABELS[booking.topic]}`,
    booking.meetLink ? `Google Meet: ${booking.meetLink}` : 'A Google Meet link is provided after the Owner confirms this request.',
    'All times are Eastern Time (America/New_York).',
  ].join('\\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Premium TechNoir LLC//Client Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.referenceId}@premiumtechnoir.org`,
    `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${icsEscape(summary)}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${booking.format === 'video' ? 'Google Meet' : booking.format === 'phone' ? 'Phone call' : 'Email consultation'}`,
    `STATUS:${booking.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'}`,
    `X-WR-TIMEZONE:${BOOKING_TIMEZONE}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
