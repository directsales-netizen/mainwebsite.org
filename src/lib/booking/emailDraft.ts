import { FORMAT_LABELS, STATUS_LABELS, TOPIC_LABELS, type BookingRecord } from './types';
import { formatEtDateTime } from './timezone';

const SIGNATURE = `Warm regards,
Daniela Miranda
Owner & Managing Member
Premium TechNoir LLC`;

export function buildOwnerEmailDraft(booking: BookingRecord): { subject: string; body: string; mailto: string } {
  const when = booking.scheduledStartUtc
    ? formatEtDateTime(booking.scheduledStartUtc)
    : 'Email consultation (no live time slot)';
  const subject = `Premium TechNoir booking ${booking.referenceId} — ${STATUS_LABELS[booking.status]}`;
  const lines = [
    `Hello ${booking.name},`,
    '',
    `Thank you for your booking request with Premium TechNoir LLC.`,
    '',
    `Reference: ${booking.referenceId}`,
    `Status: ${STATUS_LABELS[booking.status]}`,
    `Format: ${FORMAT_LABELS[booking.format]}${
      booking.format === 'phone' && booking.durationMinutes ? ` (${booking.durationMinutes} min)` : ''
    }`,
    `Topic: ${TOPIC_LABELS[booking.topic]}`,
    `When: ${when}`,
  ];

  if (booking.status === 'confirmed' && booking.format === 'video') {
    lines.push(
      booking.meetLink
        ? `Google Meet: ${booking.meetLink}`
        : 'A Google Meet link will follow once it is ready.'
    );
  }
  if (booking.ownerNote) {
    lines.push('', booking.ownerNote);
  }
  if (booking.status === 'pending') {
    lines.push('', 'This request is pending confirmation. No meeting is scheduled until I confirm it.');
  }
  if (booking.status === 'declined') {
    lines.push('', 'I am unable to confirm this request as submitted. Reply to this email if you would like to suggest another time.');
  }

  lines.push('', SIGNATURE);
  const body = lines.join('\n');
  const mailto = `mailto:${encodeURIComponent(booking.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailto };
}
