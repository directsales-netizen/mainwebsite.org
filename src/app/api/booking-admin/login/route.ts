import { NextResponse, type NextRequest } from 'next/server';
import {
  bookingAdminCookieName,
  createOwnerSessionToken,
  isOwnerPasscodeConfigured,
  ownerSessionCookieOptions,
  verifyOwnerPasscode,
} from '@/lib/booking/auth';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { clientIp } from '@/lib/booking/http';

export const runtime = 'nodejs';

const limiter = createRateLimiter(6, 10 * 60 * 1000);

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  if (!isOwnerPasscodeConfigured()) {
    return NextResponse.json(
      { error: 'Owner review is locked until OWNER_PASSCODE is configured.' },
      { status: 503 }
    );
  }
  if (limiter.isRateLimited(clientIp(request))) {
    return NextResponse.json({ error: 'Too many attempts. Please try again shortly.' }, { status: 429 });
  }

  let body: { passcode?: string };
  try {
    body = (await request.json()) as { passcode?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (!body.passcode || !verifyOwnerPasscode(body.passcode)) {
    return NextResponse.json({ error: 'Incorrect passcode.' }, { status: 401 });
  }

  const token = await createOwnerSessionToken();
  if (!token) {
    return NextResponse.json({ error: 'Owner review is locked until OWNER_PASSCODE is configured.' }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(bookingAdminCookieName(), token, ownerSessionCookieOptions());
  return response;
}
