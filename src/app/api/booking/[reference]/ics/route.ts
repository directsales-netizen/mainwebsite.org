import { NextResponse } from 'next/server';
import { getBookingForClient } from '@/lib/booking/service';
import { buildBookingIcs } from '@/lib/booking/ics';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ reference: string }> }) {
  const { reference } = await context.params;
  const booking = await getBookingForClient(reference.toUpperCase());
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  }

  return new NextResponse(buildBookingIcs(booking), {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${booking.referenceId}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
