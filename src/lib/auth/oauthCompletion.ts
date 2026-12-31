import type { CustomerAuthProvider } from '@/types/customer';

/**
 * Pure decision logic for /api/customer/auth/oauth-complete.
 *
 * The provider is taken from the Auth.js session (which is filled from the
 * signed Auth.js JWT), never from the ?provider= query parameter, which any
 * caller can set. Only free Google OAuth is enabled for buyers, and Google
 * sign-in is accepted only when Google reported email_verified === true.
 */

export const ENABLED_OAUTH_PROVIDERS: readonly CustomerAuthProvider[] = ['google'];

export type OAuthCompletionDecision =
  | { ok: true; provider: CustomerAuthProvider; email: string }
  | { ok: false; reason: 'no-session' | 'provider-not-allowed' | 'email-not-verified' };

export function decideOAuthCompletion(session: {
  email?: string | null;
  user?: { email?: string | null } | null;
  oauthProvider?: string | null;
  googleEmailVerified?: boolean;
} | null | undefined): OAuthCompletionDecision {
  // Auth.js puts the address on session.user.email. Tests and some callers
  // pass a flattened { email } object. Accept either shape.
  const email = (session?.email ?? session?.user?.email)?.trim();
  if (!session || !email) return { ok: false, reason: 'no-session' };

  const provider = session.oauthProvider;
  if (provider !== 'google' || !ENABLED_OAUTH_PROVIDERS.includes(provider)) {
    return { ok: false, reason: 'provider-not-allowed' };
  }
  if (session.googleEmailVerified !== true) return { ok: false, reason: 'email-not-verified' };
  return { ok: true, provider, email };
}

/** Maps a /login?error= code to a buyer-facing message. Returns null when there is no error. */
export function loginErrorMessage(code: string | string[] | undefined | null): string | null {
  if (code === undefined || code === null) return null;
  const value = Array.isArray(code) ? code[0] : code;
  if (!value) return null;
  switch (value) {
    case 'oauth':
    case 'OAuthCallback':
    case 'OAuthSignin':
    case 'OAuthAccountNotLinked':
    case 'Callback':
      return "We couldn't sign you in with Google. Please try again, or log in with your email and password.";
    case 'AccessDenied':
      return "Google sign-in was cancelled or your Google email address isn't verified. Please try again, or log in with your email and password.";
    case 'Configuration':
      return 'Google sign-in is not available right now. Please log in with your email and password.';
    case 'expired-link':
      return 'That sign-in link has expired or was already used. Please request a new one.';
    default:
      return 'Something went wrong while signing you in. Please try again.';
  }
}
