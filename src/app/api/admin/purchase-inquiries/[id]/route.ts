import { NextResponse, type NextRequest } from 'next/server';
import { requireSuperAdminSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { getPurchaseInquiryById, updatePurchaseInquiry } from '@/lib/checkout/inquiries';
import { validateCartItems } from '@/lib/checkout/validateCartItems';
import { sendInquiryApprovedEmail, sendInquiryRejectedEmail } from '@/lib/email/resend';

export const runtime = 'nodejs';

type ActionBody = { action: 'approve' } | { action: 'reject'; reason: string };

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireSuperAdminSessionWithOtp();
  if (!session) return response;

  const { id } = await params;

  let body: ActionBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const inquiry = await getPurchaseInquiryById(id);
  if (!inquiry) {
    return NextResponse.json({ error: 'Purchase inquiry not found.' }, { status: 404 });
  }
  if (inquiry.status !== 'pending') {
    return NextResponse.json({ error: `This inquiry has already been ${inquiry.status}.` }, { status: 409 });
  }

  if (body.action === 'reject') {
    if (!body.reason?.trim()) {
      return NextResponse.json({ error: 'A rejection reason is required.' }, { status: 400 });
    }

    const updated = await updatePurchaseInquiry(id, {
      status: 'rejected',
      rejectionReason: body.reason.trim(),
      reviewedBy: session.sub,
      reviewedAt: new Date().toISOString(),
    });
    await logActivity({ actor: session.sub, action: 'reject', target: `purchase inquiry ${id}`, detail: body.reason.trim() });
    void sendInquiryRejectedEmail(inquiry.email, inquiry.id, body.reason.trim());

    return NextResponse.json(updated);
  }

  if (body.action === 'approve') {
    const validation = await validateCartItems(inquiry.items.map((item) => ({ productId: item.productId, quantity: item.quantity })));
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 409 });
    }

    const origin = new URL(request.url).origin;
    const updated = await updatePurchaseInquiry(id, {
      status: 'approved',
      reviewedBy: session.sub,
      reviewedAt: new Date().toISOString(),
    });
    await logActivity({ actor: session.sub, action: 'approve', target: `purchase inquiry ${id}`, detail: 'manual payment request' });
    void sendInquiryApprovedEmail(inquiry.email, inquiry.id, `${origin}/pay`);

    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
