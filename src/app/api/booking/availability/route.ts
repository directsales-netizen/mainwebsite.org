import { NextResponse, type NextRequest } from 'next/server';
import { getPublicAvailability } from '@/lib/booking/service';
import { parseEtDate } from '@/lib/booking/timezone';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get('date') ?? '';
  const duration = Number(request.nextUrl.searchParams.get('duration') ?? '30');
  if (!parseEtDate(date)) {
    return NextResponse.json({ error: 'Choose a valid date.' }, { status: 400 });
  }
  if (duration !== 15 && duration !== 30) {
    return NextResponse.json({ error: 'Duration must be 15 or 30 minutes.' }, { status: 400 });
  }

  try {
    const slots = await getPublicAvailability(date, duration);
    return NextResponse.json({
      date,
      timezone: 'America/New_York',
      timezoneLabel: 'Eastern Time',
      slots,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load availability.';
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
