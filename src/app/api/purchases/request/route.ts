import { NextResponse, type NextRequest } from 'next/server';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { createManualPurchase } from '@/lib/purchases/store';
import { isPlanOption, isPreferredPaymentMethod, PAYMENT_METHOD_LABELS } from '@/lib/purchases/plans';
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

  try {
    const purchase = await createManualPurchase({ name, businessName, email, phone, plan, paymentMethod });
    try {
      const notified = await sendInboxNotification({
        kind: 'plan',
        name: purchase.name,
        origin: new URL(request.url).origin,
        adminPath: '/admin/purchases',
        fields: [
          { label: 'Reference', value: purchase.id },
          { label: 'Name', value: purchase.name },
          { label: 'Business name', value: purchase.businessName },
          { label: 'Email', value: purchase.email },
          { label: 'Phone', value: purchase.phone },
          { label: 'Plan', value: purchase.plan },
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
    return NextResponse.json({ ok: true, id: purchase.id, status: purchase.status }, { status: 201 });
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: 'Purchase storage is not configured.' }, { status: 503 });
    }
    throw error;
  }
}
