import { NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, getSessionTtlSeconds, signSession, type SessionRole } from '@/lib/admin/session';
import { ADMIN_REMEMBER_COOKIE, REMEMBER_TTL_SECONDS, signRememberToken } from '@/lib/admin/rememberToken';
import { recordSession } from '@/lib/admin/sessionRegistry';
import { getRequestIp, maskIpForStorage, parseUserAgent } from '@/lib/admin/visitorIntel';
import { getSecuritySettings } from '@/lib/admin/securitySettings';
import { sendSecurityAlertEmail } from '@/lib/email/resend';

export async function attachAdminSessionCookies(
  response: NextResponse,
  input: {
    email: string;
    role: SessionRole;
    rememberMe?: boolean;
    requestHeaders?: Headers;
  }
): Promise<string> {
  const sid = crypto.randomUUID();
  const token = await signSession(input.email, input.role, sid);
  const secure = process.env.NODE_ENV === 'production';
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: await getSessionTtlSeconds(),
  });

  if (input.rememberMe) {
    const rememberToken = await signRememberToken(input.email, input.role, sid);
    response.cookies.set(ADMIN_REMEMBER_COOKIE, rememberToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: REMEMBER_TTL_SECONDS,
    });

    const userAgent = input.requestHeaders?.get('user-agent') ?? '';
    const { browser, os } = parseUserAgent(userAgent);
    const now = new Date().toISOString();
    const maskedIp = maskIpForStorage(getRequestIp(input.requestHeaders ?? new Headers()));
    recordSession({
      sid,
      email: input.email,
      role: input.role,
      createdAt: now,
      lastUsedAt: now,
      userAgent,
      ip: maskedIp,
      browser,
      os,
      revoked: false,
    });

    const securitySettings = await getSecuritySettings();
    if (securitySettings.alertOnNewRememberDevice) {
      void sendSecurityAlertEmail(input.email, 'new-remembered-device', { browser, os, ip: maskedIp });
    }
  }

  return sid;
}
