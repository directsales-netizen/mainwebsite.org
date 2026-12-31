import { findOrderByProviderReference } from '@/lib/chat/orders';
import { paymentViewFromSignals, type PaymentView } from '@/lib/checkout/paymentOutcome';

export interface SuccessSearchParams {
  status?: string;
  redirect_status?: string;
  payment_intent?: string;
  session_id?: string;
  provider?: string;
  ref?: string;
}

/** Looks up the payment server-side, then classifies the page. Never trusts a success query on its own. */
export async function resolvePaymentView(params: SuccessSearchParams): Promise<PaymentView> {
  const redirectStatus = params.redirect_status;
  const status = params.status;

  if (params.payment_intent || params.session_id) {
    const reference = params.payment_intent ?? params.session_id ?? '';
    const order = reference ? await findOrderByProviderReference(reference) : null;
    return paymentViewFromSignals({
      providerStatus: order ? 'succeeded' : undefined,
      orderRecorded: Boolean(order),
      hadPaymentReference: true,
      redirectStatus,
      status,
    });
  }

  if (params.ref) {
    const order = await findOrderByProviderReference(params.ref);
    return paymentViewFromSignals({
      providerStatus: order ? 'succeeded' : undefined,
      orderRecorded: Boolean(order),
      hadPaymentReference: true,
      status,
    });
  }

  return paymentViewFromSignals({ redirectStatus, status, hadPaymentReference: false });
}
