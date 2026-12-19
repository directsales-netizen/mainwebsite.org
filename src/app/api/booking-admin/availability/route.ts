import { NextResponse, type NextRequest } from 'next/server';
import { requireOwnerSession } from '@/lib/booking/http';
import { readAvailability, updateAvailability } from '@/lib/booking/service';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';

export const runtime = 'nodejs';

export async function GET() {
  const denied = await requireOwnerSession();
  if (denied) return denied;
  const availability = await readAvailability();
  return NextResponse.json({ availability });
}

export async function PUT(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const denied = await requireOwnerSession();
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  try {
    const availability = await updateAvailability(body);
    return NextResponse.json({ availability });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save availability.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
