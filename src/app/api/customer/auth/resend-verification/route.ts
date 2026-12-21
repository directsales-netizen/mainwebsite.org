import { NextResponse, type NextRequest } from 'next/server';
import { requireCustomerSession } from '@/lib/customer/getSession';
import { findCustomerAccountByEmail } from '@/lib/customer/store';
import { issueVerificationEmail } from '@/lib/customer/sendVerification';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';

/** Signed-in customers only (proxy.ts gates /api/customer/**; checked again here). */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  const account = await findCustomerAccountByEmail(session.sub);
  if (!account) {
    return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  }
  if (account.emailVerified) {
    return NextResponse.json({ ok: true, alreadyVerified: true });
  }

  try {
    const result = await issueVerificationEmail(account.email, new URL(request.url).origin);
    if (result.status === 'rate-limited') {
      return NextResponse.json({ error: 'Too many verification emails. Try again in an hour.' }, { status: 429 });
    }
    if (result.status === 'not-sent') {
      return NextResponse.json({ error: 'Email delivery is not available right now. Try again later.' }, { status: 503 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: 'Account storage is not configured.' }, { status: 503 });
    }
    throw error;
  }
}
