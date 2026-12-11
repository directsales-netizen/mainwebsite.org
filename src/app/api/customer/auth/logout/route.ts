import { NextResponse } from 'next/server';
import { applyCustomerLogout } from '@/lib/auth/sessionCookies';

export async function POST() {
  return applyCustomerLogout(NextResponse.json({ ok: true }));
}
