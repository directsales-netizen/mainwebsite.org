import { NextResponse, type NextRequest } from 'next/server';
import { requireOwnerSession } from '@/lib/booking/http';
import { reviewBooking } from '@/lib/booking/service';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { buildOwnerEmailDraft } from '@/lib/booking/emailDraft';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const denied = await requireOwnerSession();
  if (denied) return denied;

  const { id } = await context.params;
  let body: { action?: string; meetLink?: string; ownerNote?: string };
  try {
    body = (await request.json()) as { action?: string; meetLink?: string; ownerNote?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (body.action !== 'confirm' && body.action !== 'decline' && body.action !== 'complete') {
    return NextResponse.json({ error: 'Choose confirm, decline, or complete.' }, { status: 400 });
  }

  try {
    const booking = await reviewBooking(id, body.action, {
      meetLink: body.meetLink,
      ownerNote: body.ownerNote,
    });
    return NextResponse.json({ booking: { ...booking, emailDraft: buildOwnerEmailDraft(booking) } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update this booking.';
    const status = message === 'Booking not found.' ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
