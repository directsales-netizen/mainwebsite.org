/**
 * Decides what a Paysafe `POST /paymenthub/v1/payments` response means for
 * the order. This is the server-side payment verification: an order is
 * treated as paid ONLY when Paysafe itself (server-to-server, authenticated
 * with the private API key) reports COMPLETED for exactly the reference,
 * amount and currency this server asked for. Nothing from the browser is
 * trusted.
 *
 * Self-contained (no app imports) so it can be unit-tested directly.
 *
 * Documented behavior this relies on (developer.paysafe.com):
 * - declines return HTTP 402 with `error.code` (cards/card-errors,
 *   cards/simulating-card-payments)
 * - a repeated merchantRefNum returns HTTP 409 with error code 5031
 *   ("Duplicate merchant reference" / "already been processed")
 * Status values other than COMPLETED are treated conservatively: never paid.
 */

export interface ExpectedPayment {
  merchantRefNum: string;
  /** Minor units (cents). */
  amount: number;
  currencyCode: string;
}

export type PaymentOutcome =
  | { kind: 'paid'; paymentId: string }
  /** Paysafe accepted it but hasn't finished — the webhook confirms it later. */
  | { kind: 'pending'; paymentId?: string; status: string }
  | { kind: 'declined'; code?: string; message: string }
  /** Paysafe already has a transaction for this merchantRefNum (409/5031). Not proof of payment by itself. */
  | { kind: 'duplicate' }
  /** Response didn't match what we asked for, or was unreadable. Never fulfilled. */
  | { kind: 'error'; message: string };

const PENDING_STATUSES = new Set(['PENDING', 'PROCESSING', 'RECEIVED', 'HELD', 'INITIATED']);
const FAILED_STATUSES = new Set(['FAILED', 'CANCELLED', 'CANCELED', 'DECLINED', 'EXPIRED']);

interface PaysafePaymentResponse {
  id?: unknown;
  merchantRefNum?: unknown;
  amount?: unknown;
  currencyCode?: unknown;
  status?: unknown;
  error?: { code?: unknown; message?: unknown };
}

export function evaluatePaysafePayment(httpStatus: number, body: unknown, expected: ExpectedPayment): PaymentOutcome {
  const response = (body && typeof body === 'object' ? body : {}) as PaysafePaymentResponse;
  const errorCode = response.error?.code !== undefined ? String(response.error.code) : undefined;

  if (httpStatus === 409 && errorCode === '5031') {
    return { kind: 'duplicate' };
  }

  // 402 is Paysafe's decline status. Other 4xx (401 bad credentials, 400 bad
  // request, …) are our configuration/integration problems, not the card's.
  if (httpStatus === 402) {
    return { kind: 'declined', code: errorCode, message: declineMessage(errorCode) };
  }

  if (httpStatus < 200 || httpStatus >= 300) {
    return { kind: 'error', message: `Paysafe returned HTTP ${httpStatus}${errorCode ? ` (error ${errorCode})` : ''}.` };
  }

  const status = typeof response.status === 'string' ? response.status.toUpperCase() : '';
  const paymentId = typeof response.id === 'string' && response.id ? response.id : undefined;

  if (FAILED_STATUSES.has(status)) {
    return { kind: 'declined', code: errorCode, message: declineMessage(errorCode) };
  }

  // Everything below must match exactly what this server requested.
  if (response.merchantRefNum !== expected.merchantRefNum) {
    return { kind: 'error', message: 'Paysafe response reference does not match this checkout.' };
  }
  if (response.amount !== undefined && Number(response.amount) !== expected.amount) {
    return { kind: 'error', message: 'Paysafe response amount does not match this checkout.' };
  }
  if (response.currencyCode !== undefined && String(response.currencyCode).toUpperCase() !== expected.currencyCode.toUpperCase()) {
    return { kind: 'error', message: 'Paysafe response currency does not match this checkout.' };
  }

  if (status === 'COMPLETED') {
    if (!paymentId) return { kind: 'error', message: 'Paysafe reported COMPLETED without a payment id.' };
    // Amount must be present for a completed payment — absence is not proof it matched.
    if (response.amount === undefined) return { kind: 'error', message: 'Paysafe response is missing the amount.' };
    return { kind: 'paid', paymentId };
  }

  if (PENDING_STATUSES.has(status)) {
    return { kind: 'pending', paymentId, status };
  }

  return { kind: 'error', message: `Unrecognized Paysafe payment status "${status || 'none'}".` };
}

function declineMessage(code: string | undefined): string {
  switch (code) {
    case '3022':
      return 'Your card was declined for insufficient funds. Please try another card.';
    case '3007':
      return 'The billing address didn’t match your card. Please check it and try again.';
    case '3009':
    case '3015':
      return 'Your card was declined by your bank. Please try another card or contact your bank.';
    case '3060':
      return 'Your bank requires extra verification for this payment. Please try again or use another card.';
    case '4001':
    case '4002':
      return 'This payment couldn’t be approved. Please try another card or contact us.';
    default:
      return 'Your payment was declined. Please try another card.';
  }
}
