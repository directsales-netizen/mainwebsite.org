import { NextResponse, type NextRequest } from 'next/server';
import { requireStripeConfigured } from '@/lib/stripe/client';
import { setStripeCustomerId } from '@/lib/customer/store';
import { stashPendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { prepareDirectCheckout, type CheckoutRequestBody } from '@/lib/checkout/prepareCheckout';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  let body: CheckoutRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const prepared = await prepareDirectCheckout(request, body);
  if (!prepared.ok) return prepared.response;

  const { email, name, account, items: verifiedItems, subtotal, notes, phone, shippingAddress, clientIp, store, fulfillmentType, shippingOption, containsLiveFish } = prepared;

  const { stripe, response } = requireStripeConfigured();
  if (!stripe) return response;

  // Reuse the account's Stripe Customer across visits (creating it on first
  // checkout) so Stripe can securely store the payment method and offer it
  // back on return — customers never re-type card details after visit one.
  // Guest checkouts (account === null) always get a fresh Stripe Customer;
  // there's no account record to persist the ID back onto.
  let stripeCustomerId = account?.stripeCustomerId;
  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({ email, name });
    stripeCustomerId = customer.id;
    await setStripeCustomerId(email, stripeCustomerId);
  }

  // A PaymentIntent (not a Checkout Session) because the storefront renders
  // its own embedded Stripe Elements payment form — no redirect to a
  // Stripe-hosted page. `automatic_payment_methods` (rather than a hardcoded
  // `payment_method_types` list) lets Stripe show whatever's enabled in the
  // Dashboard — card, Apple Pay, Google Pay, PayPal, Link, and any BNPL
  // methods turned on later — without another code change.
  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(subtotal * 100),
    currency: 'usd',
    customer: stripeCustomerId,
    automatic_payment_methods: { enabled: true },
    metadata: { customerEmail: email },
  });

  try {
    await stashPendingCheckout(paymentIntent.id, {
      email,
      name,
      items: verifiedItems,
      shippingAddress,
      subtotal,
      notes,
      createdAt: new Date().toISOString(),
      paymentProvider: 'stripe',
      clientIp,
      phone,
      store,
      fulfillmentType,
      shippingOption,
      containsLiveFish,
    });
  } catch (error) {
    console.error('[checkout] Failed to store the pending checkout; cancelling the PaymentIntent:', error);
    await stripe.paymentIntents.cancel(paymentIntent.id).catch((cancelError) => {
      console.error('[checkout] Failed to cancel PaymentIntent after a storage error:', cancelError);
    });
    return NextResponse.json({ error: 'Direct checkout is unavailable until order storage is configured.' }, { status: 503 });
  }

  return NextResponse.json({ clientSecret: paymentIntent.client_secret, paymentIntentId: paymentIntent.id });
}
