import { decideOAuthCompletion } from '@/lib/auth/oauthCompletion';
import { isAllowlistedAdminEmail, parseAdminEmailAllowlist } from '@/lib/admin/allowlist';
import { getConfiguredAdminRole } from '@/lib/admin/auth';
import type { SessionRole } from '@/lib/admin/session';

export type AdminGoogleDecision =
  | { ok: true; email: string; role: SessionRole }
  | { ok: false; reason: 'no-session' | 'provider-not-allowed' | 'email-not-verified' | 'not-allowlisted' | 'allowlist-empty' };

/**
 * Admin access is granted only after Google has verified the email and that
 * email is on ADMIN_EMAILS (or ADMIN_EMAIL). A customer Google session is
 * never enough on its own.
 */
export function decideAdminGoogleLogin(
  session: {
    email?: string | null;
    user?: { email?: string | null } | null;
    oauthProvider?: string | null;
    googleEmailVerified?: boolean;
  } | null | undefined,
  allowlist: string[] = parseAdminEmailAllowlist()
): AdminGoogleDecision {
  if (allowlist.length === 0) return { ok: false, reason: 'allowlist-empty' };

  const oauth = decideOAuthCompletion(session);
  if (!oauth.ok) return oauth;
  if (!isAllowlistedAdminEmail(oauth.email, allowlist)) {
    return { ok: false, reason: 'not-allowlisted' };
  }
  return { ok: true, email: oauth.email.trim().toLowerCase(), role: getConfiguredAdminRole() };
}

export { adminGoogleErrorMessage } from '@/lib/admin/googleAuthMessages';
