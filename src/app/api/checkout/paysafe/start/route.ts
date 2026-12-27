import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requirePaysafeConfigured, paysafeEnvironment } from '@/lib/paysafe/client';
import { stashPendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { prepareDirectCheckout, type CheckoutRequestBody } from '@/lib/checkout/prepareCheckout';

export const runtime = 'nodejs';

const CURRENCY = 'USD';

/**
 * Step 1 of Paysafe checkout. Same gating chain as the Stripe and PayPal
 * routes (rate limit, same-origin, server-side price/stock re-validation),
 * then records the verified cart under a fresh, unguessable merchantRefNum.
 * The browser gets back only what Paysafe Checkout needs to open: the
 * reference, the server-computed amount, currency and environment.
 */
export async function POST(request: NextRequest) {
  let body: CheckoutRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const configured = requirePaysafeConfigured();
  if (!configured.ok) return configured.response;

  const prepared = await prepareDirectCheckout(request, body);
  if (!prepared.ok) return prepared.response;

  const { email, name, items, subtotal, notes, phone, shippingAddress, clientIp, store, fulfillmentType, shippingOption, containsLiveFish } = prepared;
  const amount = Math.round(subtotal * 100);
  if (amount <= 0) {
    return NextResponse.json({ error: 'Order total must be greater than zero.' }, { status: 400 });
  }

  const merchantRefNum = `PTN-${randomUUID()}`;

  await stashPendingCheckout(merchantRefNum, {
    email,
    name,
    items,
    shippingAddress,
    subtotal,
    notes,
    createdAt: new Date().toISOString(),
    paymentProvider: 'paysafe',
    clientIp,
    phone,
    store,
    fulfillmentType,
    shippingOption,
    containsLiveFish,
  });

  return NextResponse.json({
    merchantRefNum,
    amount,
    currency: CURRENCY,
    environment: paysafeEnvironment(),
    customer: { email, name },
  });
}
