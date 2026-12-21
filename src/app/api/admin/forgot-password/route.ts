import { NextResponse, type NextRequest } from 'next/server';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { getRequestIp, maskIpForStorage } from '@/lib/admin/visitorIntel';
import { getAdminResetD1 } from '@/lib/admin/passwordResetStore';
import { FORGOT_PASSWORD_GENERIC_MESSAGE, handleForgotPassword } from '@/lib/admin/passwordReset';
import { sendAdminPasswordResetEmail } from '@/lib/email/resend';

// Per-process burst limiter (all requests, by IP). The durable per-IP and
// global limits on actual reset emails live in D1 (see passwordReset.ts).
const forgotLimiter = createRateLimiter(5, 15 * 60 * 1000);

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const rawIp = getRequestIp(request.headers);
  const ip = rawIp ? maskIpForStorage(rawIp) : null;

  if (forgotLimiter.isRateLimited(ip ?? 'unknown')) {
    // Same generic body as a normal response so rate limiting can't be used to probe.
    return NextResponse.json({ ok: true, message: FORGOT_PASSWORD_GENERIC_MESSAGE }, { status: 200 });
  }

  const body = await request.json().catch(() => null);
  const email = body && typeof body === 'object' ? (body as { email?: unknown }).email : undefined;

  const result = await handleForgotPassword(
    { email, ip, origin: new URL(request.url).origin },
    { db: await getAdminResetD1(), sendResetEmail: sendAdminPasswordResetEmail }
  );
  return NextResponse.json(result.body, { status: result.status });
}
