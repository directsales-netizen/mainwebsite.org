import { NextResponse, type NextRequest } from 'next/server';
import { createBookingRequest } from '@/lib/booking/service';
import { validateCreateBooking } from '@/lib/booking/validation';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { clientIp } from '@/lib/booking/http';

export const runtime = 'nodejs';

const limiter = createRateLimiter(8, 10 * 60 * 1000);

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  if (limiter.isRateLimited(clientIp(request))) {
    return NextResponse.json({ error: 'Too many booking requests. Please try again shortly.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const parsed = validateCreateBooking(body);
  if (!parsed.ok || !parsed.value) {
    return NextResponse.json({ error: parsed.errors[0], errors: parsed.errors }, { status: 400 });
  }

  try {
    const booking = await createBookingRequest(parsed.value);
    return NextResponse.json({
      referenceId: booking.referenceId,
      status: booking.status,
      statusLabel: 'Pending Confirmation',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save this booking.';
    const status = /no longer available|outside available/i.test(message) ? 409 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
