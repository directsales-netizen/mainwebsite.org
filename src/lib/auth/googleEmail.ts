/**
 * Google's OpenID userinfo includes `email_verified`. Anything other than
 * boolean true is unverified — a missing claim does not count.
 */
export function isGoogleEmailVerified(profile: unknown): boolean {
  if (!profile || typeof profile !== 'object') return false;
  return (profile as { email_verified?: unknown }).email_verified === true;
}
