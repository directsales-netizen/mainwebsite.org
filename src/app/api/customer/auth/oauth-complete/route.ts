import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth/config';
import { decideOAuthCompletion } from '@/lib/auth/oauthCompletion';
import { findOrCreateVerifiedCustomerAccount } from '@/lib/customer/store';
import { signCustomerSession, CUSTOMER_SESSION_COOKIE, CUSTOMER_SESSION_TTL_SECONDS } from '@/lib/customer/session';
import { addCustomerRecord } from '@/lib/admin/customers';
import { findOrCreateLoyaltyMember } from '@/lib/admin/rewards';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { safeInternalPath } from '@/lib/security/safeRedirect';
import { sendInboxNotification } from '@/lib/email/inboxNotify';

export const runtime = 'nodejs';

/**
 * Where the Google OAuth callbackUrl points (see SocialLoginButtons).
 * Auth.js has already exchanged the provider's code for an email and name
 * by the time this runs. The provider is read from the Auth.js session
 * (signed JWT), not from the ?provider= query parameter, and Google
 * sign-in is accepted only when that login carried email_verified === true.
 * This route then hands off into the app session — see src/lib/auth/config.ts.
 */
export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const from = request.nextUrl.searchParams.get('from');

  const oauthSession = await auth();
  const decision = decideOAuthCompletion(oauthSession);
  if (!decision.ok) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }
  const { email, provider } = decision;
  const name = oauthSession?.user?.name ?? email.split('@')[0];

  let account;
  let created: boolean;
  try {
    const result = await findOrCreateVerifiedCustomerAccount({ email, name, provider });
    account = result.account;
    created = result.created;
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.redirect(`${origin}/login?error=oauth`);
    }
    throw error;
  }

  if (created) {
    await Promise.all([
      addCustomerRecord({ name: account.name, email: account.email }),
      findOrCreateLoyaltyMember(account.email, account.name),
    ]);
    try {
      const notified = await sendInboxNotification({
        kind: 'signup',
        name: account.name,
        origin,
        adminPath: '/admin/customers',
        fields: [
          { label: 'Name', value: account.name },
          { label: 'Email', value: account.email },
          { label: 'Sign-up method', value: 'Google' },
        ],
      });
      if (!notified.sent) {
        console.warn(`[oauth] owner notification was not sent (${notified.reason}). The account remains saved.`);
      }
    } catch (error) {
      console.error('[oauth] owner notification failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  const token = await signCustomerSession(account.email);
  const response = NextResponse.redirect(`${origin}${safeInternalPath(from, '/account')}`);
  response.cookies.set(CUSTOMER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: CUSTOMER_SESSION_TTL_SECONDS,
  });
  return response;
}
