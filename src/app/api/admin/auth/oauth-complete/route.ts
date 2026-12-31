import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth/config';
import { decideAdminGoogleLogin } from '@/lib/admin/googleAuth';
import { attachAdminSessionCookies } from '@/lib/admin/issueSession';
import { logActivity } from '@/lib/admin/activityLog';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { safeInternalPath } from '@/lib/security/safeRedirect';

export const runtime = 'nodejs';

/**
 * Completes Google admin sign-in. Auth.js has already verified the Google
 * handshake. This route issues the admin session cookie only when the
 * verified email is on the ADMIN_EMAILS allowlist.
 */
export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const from = safeInternalPath(request.nextUrl.searchParams.get('from'), '/admin');
  const oauthSession = await auth();
  const decision = decideAdminGoogleLogin(oauthSession);

  if (!decision.ok) {
    const loginUrl = new URL('/admin/login', origin);
    loginUrl.searchParams.set('error', decision.reason);
    loginUrl.searchParams.set('from', from);
    await logActivity({
      actor: oauthSession?.user?.email ?? 'unknown',
      action: 'google-login-denied',
      target: 'admin session',
      ip: getRequestIp(request.headers),
      success: false,
      detail: decision.reason,
    });
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.redirect(`${origin}${from}`);
  await attachAdminSessionCookies(response, {
    email: decision.email,
    role: decision.role,
    rememberMe: true,
    requestHeaders: request.headers,
  });
  await logActivity({
    actor: decision.email,
    action: 'google-login',
    target: 'admin session',
    ip: getRequestIp(request.headers),
    success: true,
  });
  return response;
}
