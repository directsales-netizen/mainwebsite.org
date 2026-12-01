import { NextResponse } from 'next/server';
import { evaluatePaysafePayment, type ExpectedPayment, type PaymentOutcome } from './evaluatePayment';

/**
 * Paysafe Payments API (Payment Hub) — server side.
 * Docs: https://developer.paysafe.com/en/api-docs/payments-api/overview/
 *
 * Credentials (server-only env vars, never NEXT_PUBLIC_):
 *   PAYSAFE_API_KEY_USERNAME / PAYSAFE_API_KEY_PASSWORD — the *private*
 *     server-to-server API key from the Paysafe Business Portal.
 *   PAYSAFE_ENV — "TEST" (default) or "LIVE". Test and live use different
 *     accounts AND different keys; switching this alone does nothing useful.
 *   PAYSAFE_ACCOUNT_ID — optional; the API account number, needed only when
 *     one key serves several accounts.
 * The browser only ever gets NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY (the public /
 * single-use-token key, which Paysafe designs to be exposed).
 */

export type PaysafeEnvironment = 'TEST' | 'LIVE';

export function paysafeEnvironment(): PaysafeEnvironment {
  return process.env.PAYSAFE_ENV?.toUpperCase() === 'LIVE' ? 'LIVE' : 'TEST';
}

export function paysafeApiBase(): string {
  // Local-only escape hatch so the full flow can be exercised against a mock
  // Paysafe server in development. Ignored in production builds.
  const override = process.env.PAYSAFE_API_BASE_URL;
  if (override && process.env.NODE_ENV !== 'production') return override.replace(/\/$/, '');
  return paysafeEnvironment() === 'LIVE' ? 'https://api.paysafe.com' : 'https://api.test.paysafe.com';
}

export function isPaysafeConfigured(): boolean {
  return Boolean(
    process.env.PAYSAFE_API_KEY_USERNAME && process.env.PAYSAFE_API_KEY_PASSWORD && process.env.NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY
  );
}

/** Same "disabled until configured" shape as requireStripeConfigured()/requirePayPalConfigured(). */
export function requirePaysafeConfigured(): { ok: true } | { ok: false; response: NextResponse } {
  if (!isPaysafeConfigured()) {
    console.warn('[paysafe] PAYSAFE_API_KEY_USERNAME/PAYSAFE_API_KEY_PASSWORD/NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY not set — Paysafe checkout disabled until configured.');
    return { ok: false, response: NextResponse.json({ error: 'Card payments are not configured yet.' }, { status: 503 }) };
  }
  return { ok: true };
}

function authHeader(): string {
  const raw = `${process.env.PAYSAFE_API_KEY_USERNAME}:${process.env.PAYSAFE_API_KEY_PASSWORD}`;
  return `Basic ${Buffer.from(raw).toString('base64')}`;
}

/**
 * Charges a payment handle created by Paysafe Checkout in the browser.
 * `expected` comes from the server-side pending checkout — never the client —
 * so the amount charged and the amount verified are both the server's.
 */
export async function processPaysafePayment(expected: ExpectedPayment, paymentHandleToken: string): Promise<PaymentOutcome> {
  const body: Record<string, unknown> = {
    merchantRefNum: expected.merchantRefNum,
    amount: expected.amount,
    currencyCode: expected.currencyCode,
    paymentHandleToken,
    // Authorize and capture in one step — the order is paid when this returns COMPLETED.
    settleWithAuth: true,
    // Ask Paysafe to reject a second transaction with the same merchantRefNum (409/5031).
    dupCheck: true,
  };
  if (process.env.PAYSAFE_ACCOUNT_ID) body.accountId = process.env.PAYSAFE_ACCOUNT_ID;

  let response: Response;
  try {
    response = await fetch(`${paysafeApiBase()}/paymenthub/v1/payments`, {
      method: 'POST',
      headers: { Authorization: authHeader(), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      // Paysafe's own simulator delays some outcomes ~35 s; give it room.
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    console.error('[paysafe] Payment request failed to reach Paysafe:', error);
    // Unknown whether Paysafe processed it — the webhook (or a retry hitting
    // 409/5031) resolves this. Never report it as paid or as declined.
    return { kind: 'error', message: 'Could not reach the payment processor.' };
  }

  const json = await response.json().catch(() => null);
  const outcome = evaluatePaysafePayment(response.status, json, expected);
  if (outcome.kind === 'error') {
    console.error(`[paysafe] Unexpected payment response (HTTP ${response.status}) for ${expected.merchantRefNum}:`, outcome.message);
  }
  return outcome;
}
