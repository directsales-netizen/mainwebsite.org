import { NextResponse, type NextRequest } from 'next/server';
import { requireOwnerSession } from '@/lib/booking/http';
import { listBookingsForOwner } from '@/lib/booking/service';
import { buildOwnerEmailDraft } from '@/lib/booking/emailDraft';
import type { BookingFormat, BookingStatus } from '@/lib/booking/types';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const denied = await requireOwnerSession();
  if (denied) return denied;

  const status = (request.nextUrl.searchParams.get('status') ?? 'all') as BookingStatus | 'all';
  const format = (request.nextUrl.searchParams.get('format') ?? 'all') as BookingFormat | 'all';
  const query = request.nextUrl.searchParams.get('q') ?? '';
  const bookings = await listBookingsForOwner({ status, format, query });

  return NextResponse.json({
    bookings: bookings.map((booking) => ({
      ...booking,
      emailDraft: buildOwnerEmailDraft(booking),
    })),
  });
}
