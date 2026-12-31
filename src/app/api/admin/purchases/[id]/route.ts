import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminOrAboveSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { updateManualPurchaseStatus } from '@/lib/purchases/store';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  const { id } = await params;
  let body: { status?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (body.status !== 'paid' && body.status !== 'cancelled') {
    return NextResponse.json({ error: 'Status must be paid or cancelled.' }, { status: 400 });
  }

  const updated = await updateManualPurchaseStatus(id, body.status);
  if (!updated) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });
  if (updated.status !== body.status) {
    return NextResponse.json({ error: `This purchase is already ${updated.status}.` }, { status: 409 });
  }

  await logActivity({
    actor: session.sub,
    action: body.status === 'paid' ? 'mark-paid' : 'cancel-purchase',
    target: `purchase ${id}`,
    detail: updated.email,
  });

  return NextResponse.json(updated);
}
