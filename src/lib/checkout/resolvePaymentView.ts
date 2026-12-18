import { findOrderByProviderReference } from '@/lib/chat/orders';
import { requireStripeConfigured } from '@/lib/stripe/client';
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

  if (params.payment_intent) {
    const { stripe } = requireStripeConfigured();
    if (!stripe) {
      return paymentViewFromSignals({ redirectStatus, status, hadPaymentReference: true });
    }
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(params.payment_intent);
      const order = await findOrderByProviderReference(paymentIntent.id);
      return paymentViewFromSignals({
        providerStatus: paymentIntent.status,
        orderRecorded: Boolean(order),
        hadPaymentReference: true,
        redirectStatus,
        status,
      });
    } catch (error) {
      console.error('[checkout/success] PaymentIntent lookup failed:', error);
      return paymentViewFromSignals({ redirectStatus, status, hadPaymentReference: true });
    }
  }

  if (params.session_id) {
    const { stripe } = requireStripeConfigured();
    if (!stripe) {
      return paymentViewFromSignals({ status, hadPaymentReference: true });
    }
    try {
      const session = await stripe.checkout.sessions.retrieve(params.session_id);
      const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
      const order = paymentIntentId
        ? await findOrderByProviderReference(paymentIntentId)
        : await findOrderByProviderReference(session.id);
      const providerStatus = session.payment_status === 'paid' ? 'succeeded' : session.payment_status === 'unpaid' ? 'failed' : session.status;
      return paymentViewFromSignals({
        providerStatus,
        orderRecorded: Boolean(order),
        hadPaymentReference: true,
      });
    } catch (error) {
      console.error('[checkout/success] Checkout Session lookup failed:', error);
      return paymentViewFromSignals({ status, hadPaymentReference: true });
    }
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
