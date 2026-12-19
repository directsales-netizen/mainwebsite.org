import { NextResponse, type NextRequest } from 'next/server';
import { requireOwnerSession } from '@/lib/booking/http';
import { listBookingsForOwner } from '@/lib/booking/service';
import { bookingsToCsv, bookingsToJson } from '@/lib/booking/export';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const denied = await requireOwnerSession();
  if (denied) return denied;

  const format = request.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const bookings = await listBookingsForOwner();
  if (format === 'csv') {
    return new NextResponse(bookingsToCsv(bookings), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="premium-technoir-bookings.csv"',
        'Cache-Control': 'no-store',
      },
    });
  }

  return new NextResponse(bookingsToJson(bookings), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="premium-technoir-bookings.json"',
      'Cache-Control': 'no-store',
    },
  });
}
