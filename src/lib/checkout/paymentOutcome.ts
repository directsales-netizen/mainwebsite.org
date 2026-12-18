export type PaymentView = 'succeeded' | 'pending' | 'failed';

export interface PaymentSignals {
  /** Status from a server-side provider lookup (PaymentIntent, Checkout Session, or stored order). */
  providerStatus?: string | null;
  /** Stripe query param. Used only when the server could not look the payment up. */
  redirectStatus?: string | null;
  /** App query, currently Paysafe's `status=pending`. */
  status?: string | null;
  /** A durable order row exists for this payment reference. */
  orderRecorded?: boolean;
  /** The URL identified a payment we attempted to verify. */
  hadPaymentReference?: boolean;
}

const FAILED = new Set(['failed', 'canceled', 'cancelled', 'requires_payment_method', 'denied', 'voided', 'expired']);
const PENDING = new Set(['processing', 'pending', 'requires_action', 'requires_capture', 'requires_confirmation', 'unpaid']);
const SUCCEEDED = new Set(['succeeded', 'paid', 'complete', 'completed']);

function normalize(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * Decides what /checkout/success may claim.
 * A server status beats the query string. Success requires a recorded order
 * when we had a payment reference. A bare visit, or an unverified
 * `redirect_status=succeeded`, is not success and must not clear the cart.
 */
export function paymentViewFromSignals(input: PaymentSignals): PaymentView {
  const provider = normalize(input.providerStatus);
  const redirect = normalize(input.redirectStatus);
  const explicit = normalize(input.status);

  if (provider && FAILED.has(provider)) return 'failed';
  if (provider && PENDING.has(provider)) return 'pending';
  if (provider && SUCCEEDED.has(provider)) {
    if (input.hadPaymentReference && !input.orderRecorded) return 'pending';
    return 'succeeded';
  }

  if (explicit === 'pending') return 'pending';
  if (redirect && FAILED.has(redirect)) return 'failed';
  if (redirect && PENDING.has(redirect)) return 'pending';
  if (redirect && SUCCEEDED.has(redirect)) return 'pending';

  if (input.orderRecorded) return 'succeeded';
  if (input.hadPaymentReference) return 'pending';
  return 'failed';
}
