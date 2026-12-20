import { NextResponse, type NextRequest } from 'next/server';
import { requirePayPalConfigured, PayPalApiError } from '@/lib/paypal/client';
import { capturePayPalOrder } from '@/lib/paypal/orders';
import { getCustomerSession } from '@/lib/customer/getSession';
import { getPendingCheckout, deletePendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { hasProcessedEvent, markEventProcessed } from '@/lib/checkout/processedEvents';
import { fulfillPendingCheckout } from '@/lib/checkout/fulfillPendingCheckout';
import { paidAmountMatches } from '@/lib/checkout/paidAmount';
import { logActivity } from '@/lib/admin/activityLog';

export const runtime = 'nodejs';

/**
 * Called once the buyer approves payment in the PayPal popup. The capture
 * call itself is server-to-server (trusted — this app talking directly to
 * PayPal over OAuth2), so a COMPLETED result here can fulfill immediately.
 * The PayPal webhook (PAYMENT.CAPTURE.COMPLETED) is the idempotent backstop
 * for the rarer PENDING-at-capture-time case, and for reconciling anything
 * that happens if this request never lands (tab closed mid-flight, etc).
 */
export async function POST(request: NextRequest) {
  const configured = requirePayPalConfigured();
  if (!configured.ok) return configured.response;

  let body: { orderId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const orderId = body.orderId;
  if (!orderId) {
    return NextResponse.json({ error: 'Missing PayPal order id.' }, { status: 400 });
  }

  const pending = await getPendingCheckout(orderId);
  if (!pending) {
    return NextResponse.json({ error: 'This order was not found or has already been processed.' }, { status: 404 });
  }

  // Account checkouts can only be captured by the same signed-in customer.
  // Guest checkouts (allowed unless settings.requireAccountForCheckout is on)
  // have no session to compare: the PayPal Order id is only known to the
  // buyer's browser, and capturing it only charges the buyer who approved it
  // in PayPal. Records stashed before the `guest` flag existed are treated
  // as account checkouts, which was the previous behavior.
  if (!pending.guest) {
    const customerSession = await getCustomerSession();
    if (!customerSession) {
      return NextResponse.json({ error: 'Please log in again to finish checkout.' }, { status: 401 });
    }
    if (pending.email !== customerSession.sub) {
      return NextResponse.json({ error: 'This order does not belong to your account.' }, { status: 403 });
    }
  }

  try {
    const capture = await capturePayPalOrder(orderId);

    if (capture.status === 'COMPLETED' && capture.captureId) {
      if (!paidAmountMatches(pending.subtotal, capture.amountMinor, capture.currency)) {
        console.error(`[paypal] Amount mismatch for ${capture.captureId}: paid ${capture.amountMinor ?? 'unknown'} ${capture.currency ?? ''}, expected ${Math.round(pending.subtotal * 100)} USD.`);
        await logActivity({
          actor: 'paypal-capture',
          action: 'payment-amount-mismatch',
          target: `paypal ${capture.captureId}`,
          detail: `Paid ${capture.amountMinor ?? 'unknown'} ${capture.currency ?? ''}, cart total ${Math.round(pending.subtotal * 100)} USD cents — not fulfilled.`,
        });
        return NextResponse.json({ error: 'Payment amount did not match the order.' }, { status: 409 });
      }
      // Same idempotency ledger the webhook uses (src/lib/checkout/processedEvents.ts)
      // — if the webhook for this same capture already fulfilled it, skip.
      const idempotencyKey = `paypal:capture:${capture.captureId}`;
      if (!(await hasProcessedEvent(idempotencyKey))) {
        await fulfillPendingCheckout(pending, capture.captureId);
        await markEventProcessed(idempotencyKey);
      }
      await deletePendingCheckout(orderId);
      return NextResponse.json({ status: 'COMPLETED', captureId: capture.captureId });
    }

    if (capture.status === 'PENDING') {
      // Left in pendingCheckouts — PAYMENT.CAPTURE.COMPLETED will fulfill it
      // once PayPal finishes processing (e.g. an eCheck-funded payment).
      return NextResponse.json({ status: 'PENDING' });
    }

    return NextResponse.json({ error: `Payment was not completed (${capture.status}).` }, { status: 402 });
  } catch (error) {
    console.error('[paypal] Capture failed:', error);
    const message = error instanceof PayPalApiError ? error.message : 'Something went wrong completing your PayPal payment.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
