import { NextResponse, type NextRequest } from 'next/server';
import { verifyPaysafeWebhookSignature } from '@/lib/paysafe/webhookSignature';
import { summarizePaysafeWebhook } from '@/lib/paysafe/webhookEvent';
import { confirmPaysafePayment } from '@/lib/paysafe/confirmPayment';
import { claimEvent, releaseEvent } from '@/lib/checkout/processedEvents';
import { logActivity } from '@/lib/admin/activityLog';

export const runtime = 'nodejs';

/**
 * Paysafe Payments API webhook. Backstop for the browser-initiated payment
 * call: confirms payments that were still processing, and payments whose
 * browser request never landed (tab closed, network drop).
 *
 * Register this URL in the Paysafe Business Portal for at least
 * PAYMENT_COMPLETED, PAYMENT_FAILED and REFUND_COMPLETED, and put the
 * portal's webhook HMAC key in PAYSAFE_WEBHOOK_HMAC_KEY.
 */
export async function POST(request: NextRequest) {
  const hmacKey = process.env.PAYSAFE_WEBHOOK_HMAC_KEY;
  if (!hmacKey) {
    console.warn('[paysafe webhook] PAYSAFE_WEBHOOK_HMAC_KEY is not set — webhook disabled until configured.');
    return NextResponse.json({ error: 'Webhook not configured.' }, { status: 503 });
  }

  // Raw bytes — the signature covers the exact body Paysafe sent.
  const rawBody = await request.text();
  if (!verifyPaysafeWebhookSignature(rawBody, request.headers.get('signature'), hmacKey)) {
    console.error('[paysafe webhook] Signature verification failed — rejecting.');
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  }

  const event = summarizePaysafeWebhook(parsed);
  if (!event) {
    // Log the shape (keys only, no values) so the envelope can be confirmed against real sandbox traffic.
    console.warn('[paysafe webhook] Unrecognized payload; top-level keys:', Object.keys(parsed as object));
    return NextResponse.json({ received: true });
  }

  // Redelivery of an event already handled is a no-op.
  const eventLedgerKey = `paysafe:event:${event.eventKey}`;
  if (!(await claimEvent(eventLedgerKey))) {
    return NextResponse.json({ received: true });
  }

  try {
    if (event.kind === 'payment_completed') {
      if (!event.merchantRefNum || !event.paymentId) {
        console.warn(`[paysafe webhook] ${event.eventName} without merchantRefNum/id — ignoring.`);
      } else if (event.currencyCode && event.currencyCode !== 'USD') {
        console.error(`[paysafe webhook] ${event.merchantRefNum} paid in ${event.currencyCode}, expected USD — not fulfilling.`);
      } else {
        const result = await confirmPaysafePayment(event.merchantRefNum, event.paymentId, event.amount, 'webhook');
        console.info(`[paysafe webhook] ${event.eventName} ${event.merchantRefNum}: ${result}`);
      }
    } else if (event.kind === 'payment_failed') {
      console.warn(`[paysafe webhook] ${event.eventName} for ${event.merchantRefNum ?? 'unknown reference'}.`);
    } else if (event.kind === 'refund_completed') {
      await logActivity({
        actor: 'paysafe-webhook',
        action: 'refund-reported',
        target: `paysafe ${event.paymentId ?? 'refund'}`,
        detail: `Paysafe reported a completed refund${event.amount !== undefined ? ` of $${(event.amount / 100).toFixed(2)}` : ''}${event.merchantRefNum ? ` for ${event.merchantRefNum}` : ''}. Update the order's refund status in the admin dashboard.`,
      });
    }
  } catch (error) {
    // Let Paysafe retry (it retries on 4XX/5XX).
    await releaseEvent(eventLedgerKey);
    console.error('[paysafe webhook] Handling failed:', error);
    return NextResponse.json({ error: 'Processing failed.' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
