import { NextResponse, type NextRequest } from 'next/server';
import { registerCustomer } from '@/lib/customer/auth';
import { signCustomerSession, CUSTOMER_SESSION_COOKIE, CUSTOMER_SESSION_TTL_SECONDS } from '@/lib/customer/session';
import { issueVerificationEmail } from '@/lib/customer/sendVerification';
import { addCustomerRecord } from '@/lib/admin/customers';
import { findOrCreateLoyaltyMember } from '@/lib/admin/rewards';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { getRequestIp } from '@/lib/admin/visitorIntel';

const registerLimiter = createRateLimiter(5, 10 * 60 * 1000);

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (registerLimiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  }

  let body: { email?: string; password?: string; name?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const { email, password, name } = body;
  if (!email || !password || !name) {
    return NextResponse.json({ error: 'Name, email, and password are required.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
  }

  let result;
  try {
    result = await registerCustomer(email, password, name);
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: 'Account storage is not configured.' }, { status: 503 });
    }
    throw error;
  }
  if (!result.ok) {
    return NextResponse.json({ error: 'An account with that email already exists.' }, { status: 409 });
  }

  // Registration signs the customer in immediately. Verification is confirmed
  // from the emailed link, and is never a login gate, so an account is never
  // stuck if RESEND_API_KEY isn't configured.
  await Promise.all([
    addCustomerRecord({ name, email }),
    findOrCreateLoyaltyMember(email, name),
  ]);

  // A storage or delivery problem here must not undo a created account: the
  // customer can resend the link from /account.
  let verificationEmailSent = false;
  try {
    const issued = await issueVerificationEmail(result.account.email, new URL(request.url).origin);
    verificationEmailSent = issued.status === 'sent';
  } catch (error) {
    console.error('[register] could not issue a verification link:', error);
  }

  const sessionToken = await signCustomerSession(result.account.email);
  const response = NextResponse.json({
    ok: true,
    email: result.account.email,
    name: result.account.name,
    verificationEmailSent,
  });
  response.cookies.set(CUSTOMER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: CUSTOMER_SESSION_TTL_SECONDS,
  });
  return response;
}
