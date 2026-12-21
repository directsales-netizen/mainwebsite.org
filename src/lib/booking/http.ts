import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { bookingAdminCookieName, isOwnerPasscodeConfigured, verifyOwnerSessionToken } from './auth';

export async function requireOwnerSession(): Promise<NextResponse | null> {
  if (!isOwnerPasscodeConfigured()) {
    return NextResponse.json(
      { error: 'Owner review is locked until OWNER_PASSCODE is configured.' },
      { status: 503 }
    );
  }
  const jar = await cookies();
  const token = jar.get(bookingAdminCookieName())?.value;
  const ok = await verifyOwnerSessionToken(token);
  if (!ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function clientIp(request: NextRequest): string {
  return request.headers.get('cf-connecting-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
