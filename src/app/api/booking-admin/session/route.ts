import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { bookingAdminCookieName, isOwnerPasscodeConfigured, verifyOwnerSessionToken } from '@/lib/booking/auth';

export const runtime = 'nodejs';

export async function GET() {
  const configured = isOwnerPasscodeConfigured();
  if (!configured) {
    return NextResponse.json({ configured: false, authenticated: false });
  }
  const jar = await cookies();
  const authenticated = await verifyOwnerSessionToken(jar.get(bookingAdminCookieName())?.value);
  return NextResponse.json({ configured: true, authenticated });
}
