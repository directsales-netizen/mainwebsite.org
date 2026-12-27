import { NextResponse, type NextRequest } from 'next/server';
import { getBusinessSettings } from '@/lib/admin/settings';
import { getCustomerSession } from '@/lib/customer/getSession';
import { findCustomerAccountByEmail } from '@/lib/customer/store';
import { validateCartItems } from '@/lib/checkout/validateCartItems';
import { requireStripeConfigured } from '@/lib/stripe/client';
import { guardStripePost, stripeJson, stripeKeyGate } from '@/lib/stripe/guard';
import { ADDRESS_COLLECTED_AT_CHECKOUT, checkoutOrigin, openHostedCheckout } from '@/lib/stripe/hostedSession';
import { catalogUnitAmountCents } from '@/lib/stripe/money';
import type { PendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { isLiveStripeCheckoutEnabled } from '@/lib/stripe/mode';
import { validateFulfillment } from '@/lib/clearbloom/fulfillment';

export const runtime = 'nodejs';

interface CheckoutItem {
  productId?: unknown;
  quantity?: unknown;
}

interface CheckoutBody {
  items?: CheckoutItem[];
  email?: unknown;
  name?: unknown;
  notes?: unknown;
  phone?: unknown;
  shippingAddress?: {
    line1?: unknown;
    line2?: unknown;
    city?: unknown;
    state?: unknown;
    zip?: unknown;
  };
  store?: unknown;
  fulfillmentType?: unknown;
  shippingOption?: unknown;
}

/**
 * Hosted Stripe Checkout for catalog products.
 * Prices come only from validateCartItems. The request body has no price field
 * that this route reads. Live secret keys are refused unless
 * STRIPE_LIVE_CHECKOUT_ENABLED="1".
 */
export async function POST(request: NextRequest) {
  const guard = await guardStripePost(request);
  if (!guard.ok) return guard.response;

  let body: CheckoutBody;
  try {
    body = await request.json();
  } catch {
    return stripeJson({ error: 'Invalid request.', code: 'invalid_request' }, 400);
  }

  const requested = (body.items ?? []).map((item) => ({
    productId: typeof item.productId === 'string' ? item.productId : '',
    quantity: typeof item.quantity === 'number' ? item.quantity : Number.NaN,
  }));
  const store = body.store === 'clearbloom' ? 'clearbloom' : 'technoir';
  const validation = await validateCartItems(requested, { store, rejectSample: store === 'clearbloom' });
  if (!validation.ok) {
    return stripeJson({ error: validation.error, code: 'invalid_cart' }, validation.status);
  }

  const keyGate = stripeKeyGate();
  if (keyGate) return keyGate;

  const settings = await getBusinessSettings();
  if (settings.ordersPaused) {
    return stripeJson(
      {
        error: 'Online ordering is temporarily paused. Please email support or use the AI assistant to place an order.',
        code: 'orders_paused',
      },
      503
    );
  }
  // Business settings default to inquiry-only and can only be changed through
  // Redis-backed admin settings. With live checkout explicitly enabled, the
  // operator has chosen direct Stripe Checkout instead.
  if (settings.inquiryOnlyMode && !isLiveStripeCheckoutEnabled()) {
    return stripeJson(
      {
        error: 'Direct checkout is turned off. Continue to checkout to submit a purchase request.',
        message: 'Direct checkout is turned off. Continue to checkout to submit a purchase request.',
        code: 'inquiry_only',
      },
      409
    );
  }

  const identity = await resolveBuyer(body);
  if (!identity.ok) return identity.response;

  const shipping = readShipping(body.shippingAddress);
  const fulfillment = validateFulfillment({
    store,
    fulfillmentType: body.fulfillmentType,
    shippingOption: body.shippingOption,
    zip: shipping?.zip,
    containsLiveFish: validation.containsLiveFish,
  });
  if (!fulfillment.ok) {
    return stripeJson({ error: fulfillment.error, code: 'invalid_fulfillment' }, 400);
  }
  const { stripe, response } = requireStripeConfigured();
  if (!stripe) return response;

  const pending: PendingCheckout = {
    email: identity.email,
    name: identity.name,
    items: validation.items,
    shippingAddress: shipping ?? ADDRESS_COLLECTED_AT_CHECKOUT,
    subtotal: validation.subtotal,
    notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) || undefined : undefined,
    phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) || undefined : undefined,
    createdAt: new Date().toISOString(),
    paymentProvider: 'stripe',
    clientIp: guard.ip,
    store: fulfillment.store,
    fulfillmentType: fulfillment.fulfillmentType,
    shippingOption: fulfillment.shippingOption,
    containsLiveFish: validation.containsLiveFish,
  };

  const opened = await openHostedCheckout({
    stripe,
    origin: checkoutOrigin(request),
    flow: 'catalog',
    customerEmail: identity.providedEmail ? identity.email : undefined,
    collectShipping: !shipping,
    metadata: { flow: 'catalog' },
    lineItems: validation.items.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: catalogUnitAmountCents(item.price),
        product_data: { name: item.title.slice(0, 250) },
      },
    })),
    pending,
  });

  if (!opened.ok) return opened.response;
  return stripeJson({ url: opened.url, message: 'Continue to Stripe to pay.' }, 200);
}

type BuyerResult =
  | { ok: true; email: string; name: string; providedEmail: boolean }
  | { ok: false; response: NextResponse };

async function resolveBuyer(body: CheckoutBody): Promise<BuyerResult> {
  const session = await getCustomerSession();
  if (session) {
    const account = await findCustomerAccountByEmail(session.sub);
    if (!account?.emailVerified) {
      return { ok: false, response: stripeJson({ error: 'Please verify your email before completing checkout.', code: 'email_unverified' }, 403) };
    }
    return { ok: true, email: account.email, name: account.name, providedEmail: true };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, response: stripeJson({ error: 'A valid email address is required.', code: 'invalid_email' }, 400) };
  }
  if (email) {
    return { ok: true, email, name: name || 'Customer', providedEmail: true };
  }
  return { ok: true, email: 'pending-checkout@premiumtechnoir.invalid', name: name || 'Customer', providedEmail: false };
}

function readShipping(address: CheckoutBody['shippingAddress']): PendingCheckout['shippingAddress'] | null {
  if (!address) return null;
  const line1 = typeof address.line1 === 'string' ? address.line1.trim().slice(0, 200) : '';
  const city = typeof address.city === 'string' ? address.city.trim().slice(0, 100) : '';
  const state = typeof address.state === 'string' ? address.state.trim().slice(0, 50) : '';
  const zip = typeof address.zip === 'string' ? address.zip.trim().slice(0, 20) : '';
  if (!line1 || !city || !state || !zip) return null;
  const line2 = typeof address.line2 === 'string' ? address.line2.trim().slice(0, 200) : '';
  return { line1, line2: line2 || undefined, city, state, zip };
}
