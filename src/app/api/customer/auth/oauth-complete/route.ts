import { NextResponse, type NextRequest } from 'next/server';
import { auth, type ConfiguredOAuthProvider } from '@/lib/auth/config';
import { findOrCreateVerifiedCustomerAccount } from '@/lib/customer/store';
import { signCustomerSession, CUSTOMER_SESSION_COOKIE, CUSTOMER_SESSION_TTL_SECONDS } from '@/lib/customer/session';
import { addCustomerRecord } from '@/lib/admin/customers';
import { findOrCreateLoyaltyMember } from '@/lib/admin/rewards';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { safeInternalPath } from '@/lib/security/safeRedirect';

export const runtime = 'nodejs';

/**
 * Where every OAuth provider's callbackUrl points (see SocialLoginButtons).
 * Auth.js has already exchanged the provider's code for an email and name
 * by the time this runs. Google sign-in is accepted only when that login
 * carried email_verified. This route then hands off into the app session
 * — see src/lib/auth/config.ts.
 */
export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const from = request.nextUrl.searchParams.get('from');
  const provider = request.nextUrl.searchParams.get('provider') as ConfiguredOAuthProvider | null;

  const oauthSession = await auth();
  const email = oauthSession?.user?.email;
  if (!email) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }
  // Google must present email_verified. A missing flag (older session, or a
  // query param that claims Google without a verified Google login) fails closed.
  if ((provider ?? 'google') === 'google' && oauthSession.googleEmailVerified !== true) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }
  const name = oauthSession.user?.name ?? email.split('@')[0];

  let account;
  let created: boolean;
  try {
    const result = await findOrCreateVerifiedCustomerAccount({
      email,
      name,
      provider: provider ?? 'google',
    });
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
