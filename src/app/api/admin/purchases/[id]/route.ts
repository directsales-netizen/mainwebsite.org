import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminOrAboveSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { markManualPurchaseInvoiceSent, updateManualPurchaseStatus } from '@/lib/purchases/store';

export const runtime = 'nodejs';

const INVOICE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  const { id } = await params;
  let body: { status?: unknown; paypalInvoiceNumber?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (body.status === 'invoice sent') {
    const paypalInvoiceNumber = typeof body.paypalInvoiceNumber === 'string' ? body.paypalInvoiceNumber.trim() : '';
    if (!INVOICE_PATTERN.test(paypalInvoiceNumber)) {
      return NextResponse.json({ error: 'Enter the PayPal invoice number.' }, { status: 400 });
    }
    const updated = await markManualPurchaseInvoiceSent(id, paypalInvoiceNumber);
    if (!updated) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });
    if (updated.status !== 'invoice sent' || updated.paypalInvoiceNumber !== paypalInvoiceNumber) {
      return NextResponse.json({ error: `This purchase is already ${updated.status}.` }, { status: 409 });
    }
    await logActivity({
      actor: session.sub,
      action: 'invoice-sent',
      target: `purchase ${id}`,
      detail: paypalInvoiceNumber,
    });
    return NextResponse.json(updated);
  }

  if (body.status !== 'paid' && body.status !== 'cancelled') {
    return NextResponse.json({ error: 'Status must be invoice sent, paid, or cancelled.' }, { status: 400 });
  }

  const updated = await updateManualPurchaseStatus(id, body.status);
  if (!updated) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });
  if (updated.status !== body.status) {
    return NextResponse.json(
      {
        error:
          body.status === 'paid' && updated.status === 'pending payment'
            ? 'Mark the invoice sent before marking this purchase paid.'
            : `This purchase is already ${updated.status}.`,
      },
      { status: 409 }
    );
  }

  await logActivity({
    actor: session.sub,
    action: body.status === 'paid' ? 'mark-paid' : 'cancel-purchase',
    target: `purchase ${id}`,
    detail: updated.email,
  });

  return NextResponse.json(updated);
}
