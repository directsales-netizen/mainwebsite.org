import { NextResponse, type NextRequest } from 'next/server';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { isIpBlocked } from '@/lib/fraud/blocklists';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { stripeCheckoutGate, STRIPE_LIVE_BLOCKED_MESSAGE, STRIPE_PREVIEW_MESSAGE } from '@/lib/stripe/mode';

const limiter = createRateLimiter(10, 10 * 60 * 1000);

export function stripeJson(body: Record<string, unknown>, status: number): NextResponse {
  return NextResponse.json(body, { status });
}

/**
 * Shared browser guard for hosted Checkout and quote payment.
 * Returns a response when the request must stop before any Stripe call.
 */
export async function guardStripePost(request: NextRequest): Promise<{ ok: true; ip: string } | { ok: false; response: NextResponse }> {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (limiter.isRateLimited(ip)) {
    return { ok: false, response: stripeJson({ error: 'Too many attempts. Try again in a few minutes.', code: 'rate_limited' }, 429) };
  }
  if (!isSameOriginRequest(request)) {
    return { ok: false, response: stripeJson({ error: 'Invalid request origin.', code: 'invalid_origin' }, 403) };
  }
  if (await isIpBlocked(ip)) {
    return { ok: false, response: stripeJson({ error: 'Unable to process checkout from this connection.', code: 'blocked' }, 403) };
  }
  return { ok: true, ip };
}

/**
 * Preview and live-key responses. Test keys, and live keys when
 * STRIPE_LIVE_CHECKOUT_ENABLED="1", return null so the caller can continue.
 * A missing STRIPE_SECRET_KEY always fails closed (preview response).
 */
export function stripeKeyGate(): NextResponse | null {
  const gate = stripeCheckoutGate();
  if (gate === 'missing') {
    return stripeJson({ preview: true, code: 'stripe_not_connected', message: STRIPE_PREVIEW_MESSAGE }, 200);
  }
  if (gate === 'live_blocked') {
    return stripeJson({ error: STRIPE_LIVE_BLOCKED_MESSAGE, message: STRIPE_LIVE_BLOCKED_MESSAGE, code: 'live_charges_disabled' }, 403);
  }
  return null;
}
