import { NextResponse, type NextRequest } from 'next/server';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { dollarsToCents, formatUsdFromCents } from '@/lib/money';
import { createManualPurchase, toPublicPurchaseSummary } from '@/lib/purchases/store';
import {
  isPlanOption,
  isPreferredPaymentMethod,
  PAYMENT_INSTRUCTION,
  PAYMENT_METHOD_LABELS,
  planPriceUsd,
} from '@/lib/purchases/plans';
import { sendInboxNotification } from '@/lib/email/inboxNotify';

export const runtime = 'nodejs';

const limiter = createRateLimiter(5, 10 * 60 * 1000);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (limiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  let body: {
    name?: unknown;
    businessName?: unknown;
    email?: unknown;
    phone?: unknown;
    plan?: unknown;
    paymentMethod?: unknown;
    amount?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const businessName = typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 160) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
  const plan = typeof body.plan === 'string' ? body.plan.trim() : '';
  const paymentMethod = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : '';
  const catalogPriceUsd = isPlanOption(plan) ? planPriceUsd(plan) : null;
  const submittedAmountCents = dollarsToCents(
    typeof body.amount === 'number' ? body.amount : typeof body.amount === 'string' ? body.amount : ''
  );
  const amountCents = catalogPriceUsd !== null ? catalogPriceUsd * 100 : submittedAmountCents;

  if (!name || !businessName || !phone) {
    return NextResponse.json({ error: 'Name, business name, and phone are required.' }, { status: 400 });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
  }
  if (!isPlanOption(plan)) {
    return NextResponse.json({ error: 'Please choose a plan.' }, { status: 400 });
  }
  if (!isPreferredPaymentMethod(paymentMethod)) {
    return NextResponse.json({ error: 'Please choose PayPal invoice or Zelle.' }, { status: 400 });
  }
  if (catalogPriceUsd !== null && submittedAmountCents !== null && submittedAmountCents !== catalogPriceUsd * 100) {
    return NextResponse.json({ error: 'The package price does not match the catalog.' }, { status: 400 });
  }
  if (amountCents === null) {
    return NextResponse.json({ error: 'Enter the package amount from $0.50 to $1,000,000.00, with at most two decimal places.' }, { status: 400 });
  }

  try {
    const purchase = await createManualPurchase({ name, businessName, email, phone, plan, amountCents, paymentMethod });
    try {
      const notified = await sendInboxNotification({
        kind: 'plan',
        name: purchase.name,
        origin: new URL(request.url).origin,
        adminPath: '/admin/purchases',
        note: PAYMENT_INSTRUCTION,
        fields: [
          { label: 'Reference', value: purchase.id },
          { label: 'Package', value: purchase.plan },
          { label: 'Amount', value: typeof purchase.amountCents === 'number' ? formatUsdFromCents(purchase.amountCents) : '' },
          { label: 'Name', value: purchase.name },
          { label: 'Business name', value: purchase.businessName },
          { label: 'Email', value: purchase.email },
          { label: 'Phone', value: purchase.phone },
          { label: 'Preferred payment method', value: PAYMENT_METHOD_LABELS[purchase.paymentMethod] },
          { label: 'Status', value: purchase.status },
        ],
      });
      if (!notified.sent) {
        console.warn(`[purchases] notification email was not sent (${notified.reason}). The request remains stored.`);
      }
    } catch (error) {
      console.error('[purchases] notification email failed', error instanceof Error ? error.name : 'unknown');
    }
    return NextResponse.json({ ok: true, ...toPublicPurchaseSummary(purchase) }, { status: 201 });
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: 'Purchase storage is not configured.' }, { status: 503 });
    }
    throw error;
  }
}
