import { NextResponse, type NextRequest } from 'next/server';
import { requirePaysafeConfigured, processPaysafePayment } from '@/lib/paysafe/client';
import { confirmPaysafePayment, isPaysafeCheckoutFulfilled } from '@/lib/paysafe/confirmPayment';
import { getPendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { getCustomerSession } from '@/lib/customer/getSession';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { getRequestIp } from '@/lib/admin/visitorIntel';

export const runtime = 'nodejs';
// Paysafe's simulator can take ~35 s for some outcomes.
export const maxDuration = 60;

const payLimiter = createRateLimiter(10, 10 * 60 * 1000);
const REF_PATTERN = /^PTN-[0-9a-f-]{36}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_\-.:]{8,512}$/;

/**
 * Step 2 of Paysafe checkout — called with the paymentHandleToken that
 * Paysafe Checkout returned in the browser. This route, not the browser,
 * charges the card (server-to-server with the private API key) and decides
 * whether the order is paid. The amount comes from the server-side pending
 * checkout; the browser only supplies the reference and the token.
 *
 * Response `status`: COMPLETED (order placed), PENDING (Paysafe still
 * processing — the webhook will finish it), or an error.
 */
export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (payLimiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const configured = requirePaysafeConfigured();
  if (!configured.ok) return configured.response;

  let body: { merchantRefNum?: unknown; paymentHandleToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const merchantRefNum = typeof body.merchantRefNum === 'string' ? body.merchantRefNum : '';
  const paymentHandleToken = typeof body.paymentHandleToken === 'string' ? body.paymentHandleToken : '';
  if (!REF_PATTERN.test(merchantRefNum) || !TOKEN_PATTERN.test(paymentHandleToken)) {
    return NextResponse.json({ error: 'Invalid payment details.' }, { status: 400 });
  }

  const pending = await getPendingCheckout(merchantRefNum);
  if (!pending) {
    if (await isPaysafeCheckoutFulfilled(merchantRefNum)) return NextResponse.json({ status: 'COMPLETED' });
    return NextResponse.json({ error: 'This checkout has expired. Please start again — you have not been charged for it.' }, { status: 404 });
  }

  const session = await getCustomerSession();
  if (session && pending.email !== session.sub) {
    return NextResponse.json({ error: 'This checkout does not belong to your account.' }, { status: 403 });
  }

  const expected = { merchantRefNum, amount: Math.round(pending.subtotal * 100), currencyCode: 'USD' };
  const outcome = await processPaysafePayment(expected, paymentHandleToken);

  switch (outcome.kind) {
    case 'paid': {
      try {
        const result = await confirmPaysafePayment(merchantRefNum, outcome.paymentId, expected.amount, 'payment-call');
        if (result === 'fulfilled' || result === 'already_fulfilled') {
          return NextResponse.json({ status: 'COMPLETED', reference: outcome.paymentId });
        }
        // Paid but couldn't be matched to this cart — logged for review; don't tell the customer it failed.
        return NextResponse.json({ status: 'PENDING' });
      } catch (error) {
        console.error(`[paysafe] Fulfillment failed after successful payment ${outcome.paymentId}:`, error);
        // The card WAS charged; the webhook retries fulfillment. Show "being confirmed", never "failed".
        return NextResponse.json({ status: 'PENDING' });
      }
    }
    case 'pending':
      return NextResponse.json({ status: 'PENDING' });
    case 'duplicate':
      // Paysafe already has a transaction for this reference (double submit,
      // or a retry after a network drop). Only report COMPLETED if we
      // actually fulfilled it; otherwise the webhook settles it.
      if (await isPaysafeCheckoutFulfilled(merchantRefNum)) return NextResponse.json({ status: 'COMPLETED' });
      return NextResponse.json({ status: 'PENDING' });
    case 'declined':
      return NextResponse.json({ error: outcome.message, code: outcome.code }, { status: 402 });
    case 'error':
    default:
      return NextResponse.json(
        { error: 'We couldn’t confirm your payment. Please don’t pay again yet — check your email or contact us and we’ll sort it out.' },
        { status: 502 }
      );
  }
}
