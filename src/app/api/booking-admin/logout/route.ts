import { NextResponse } from 'next/server';
import { bookingAdminCookieName } from '@/lib/booking/auth';

export const runtime = 'nodejs';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(bookingAdminCookieName(), '', { httpOnly: true, path: '/', maxAge: 0 });
  return response;
}
