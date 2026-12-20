import { NextResponse, type NextRequest } from 'next/server';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { isIpBlocked } from '@/lib/fraud/blocklists';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { isHostedCheckoutAllowed, STRIPE_UNAVAILABLE_MESSAGE } from '@/lib/stripe/mode';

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

/** Returns a response when no usable Stripe key is connected; null lets the caller continue. */
export function stripeKeyGate(): NextResponse | null {
  if (isHostedCheckoutAllowed(process.env.STRIPE_SECRET_KEY, process.env.STRIPE_LIVE_CHECKOUT)) return null;
  console.warn('[stripe] Hosted checkout is off: set STRIPE_SECRET_KEY, and STRIPE_LIVE_CHECKOUT=on for a live key.');
  return stripeJson({ error: STRIPE_UNAVAILABLE_MESSAGE, message: STRIPE_UNAVAILABLE_MESSAGE, code: 'stripe_not_connected' }, 503);
}
