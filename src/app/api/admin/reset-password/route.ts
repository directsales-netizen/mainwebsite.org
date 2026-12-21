import { NextResponse, type NextRequest } from 'next/server';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { getAdminResetD1 } from '@/lib/admin/passwordResetStore';
import { handleResetPassword } from '@/lib/admin/passwordReset';
import { getSecuritySettings } from '@/lib/admin/securitySettings';
import { logActivity } from '@/lib/admin/activityLog';

const resetLimiter = createRateLimiter(10, 15 * 60 * 1000);

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (resetLimiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { token?: unknown; password?: unknown; confirmPassword?: unknown }
    | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const { passwordPolicy } = await getSecuritySettings();
  const result = await handleResetPassword(
    { token: body.token, password: body.password, confirmPassword: body.confirmPassword },
    { db: await getAdminResetD1(), passwordPolicy }
  );

  if (result.status === 200) {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? 'admin';
    await logActivity({ actor: adminEmail, action: 'update', target: 'admin account', detail: 'password reset via email link', ip });
  }

  return NextResponse.json(result.body, { status: result.status });
}
