import { NextResponse } from 'next/server';
import { getBookingForClient } from '@/lib/booking/service';
import { FORMAT_LABELS, STATUS_LABELS, TOPIC_LABELS } from '@/lib/booking/types';
import { formatEtDateTime } from '@/lib/booking/timezone';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ reference: string }> }) {
  const { reference } = await context.params;
  const booking = await getBookingForClient(reference.toUpperCase());
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  }

  return NextResponse.json({
    referenceId: booking.referenceId,
    name: booking.name,
    email: booking.email,
    phone: booking.phone,
    format: booking.format,
    formatLabel: FORMAT_LABELS[booking.format],
    topic: booking.topic,
    topicLabel: TOPIC_LABELS[booking.topic],
    durationMinutes: booking.durationMinutes,
    scheduledStartUtc: booking.scheduledStartUtc,
    scheduledStartEt: booking.scheduledStartUtc ? formatEtDateTime(booking.scheduledStartUtc) : null,
    preferredResponseWindow: booking.preferredResponseWindow,
    details: booking.details,
    notes: booking.notes,
    status: booking.status,
    statusLabel: STATUS_LABELS[booking.status],
    meetLink: booking.status === 'confirmed' ? booking.meetLink : null,
    createdAt: booking.createdAt,
    timezoneLabel: 'Eastern Time',
  });
}
