import { after, NextResponse, type NextRequest } from 'next/server';
import { getBusinessSettings } from '@/lib/admin/settings';
import { getCustomerSession } from '@/lib/customer/getSession';
import { findCustomerAccountByEmail } from '@/lib/customer/store';
import { validateCartItems } from '@/lib/checkout/validateCartItems';
import { createPurchaseInquiry } from '@/lib/checkout/inquiries';
import { dispatchInquirySubmittedNotification } from '@/lib/checkout/notifyInquiry';
import { memoryFallbackAllowed } from '@/lib/durable/errors';
import { isRedisConfigured } from '@/lib/redis';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { getRequestIp } from '@/lib/admin/visitorIntel';

export const runtime = 'nodejs';

const inquiryLimiter = createRateLimiter(10, 10 * 60 * 1000);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface InquiryRequestBody {
  // Deliberately no `price` field — see the equivalent comment in
  // /api/checkout/session/route.ts. Nothing here is trusted about cost.
  items?: { productId: string; quantity: number }[];
  shippingAddress?: { line1: string; line2?: string; city: string; state: string; zip: string };
  /** Guest checkout only — see resolveIdentity in prepareCheckout.ts for the equivalent logic on the direct-checkout path. */
  email?: string;
  name?: string;
}

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (inquiryLimiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  }

  let body: InquiryRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const items = body.items ?? [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Cart is empty.' }, { status: 400 });
  }
  if (!body.shippingAddress?.line1 || !body.shippingAddress.city || !body.shippingAddress.state || !body.shippingAddress.zip) {
    return NextResponse.json({ error: 'A complete shipping address is required.' }, { status: 400 });
  }

  const settings = await getBusinessSettings();
  if (settings.ordersPaused) {
    return NextResponse.json({ error: 'Online ordering is temporarily paused. Please email support or use the AI assistant to place an order.' }, { status: 503 });
  }

  // Logged-in customers use their (email-verified) account. Otherwise, guest
  // submission is allowed unless an admin has turned on
  // settings.requireAccountForCheckout — same gate as direct checkout
  // (src/lib/checkout/prepareCheckout.ts's resolveIdentity), applied here
  // by hand since this route doesn't go through prepareDirectCheckout
  // (inquiries never touch a payment provider).
  const customerSession = await getCustomerSession();
  let email: string;
  let name: string;

  if (customerSession) {
    email = customerSession.sub;
    const account = await findCustomerAccountByEmail(email);
    if (!account?.emailVerified) {
      return NextResponse.json({ error: 'Please verify your email before submitting a purchase request.' }, { status: 403 });
    }
    name = account.name;
  } else if (settings.requireAccountForCheckout) {
    return NextResponse.json({ error: 'An account is required to submit a purchase request.' }, { status: 401 });
  } else {
    const guestEmail = body.email?.trim().toLowerCase();
    const guestName = body.name?.trim();
    if (!guestEmail || !EMAIL_PATTERN.test(guestEmail)) {
      return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
    }
    if (!guestName) {
      return NextResponse.json({ error: 'Your name is required.' }, { status: 400 });
    }
    email = guestEmail;
    name = guestName;
  }

  const validation = await validateCartItems(items);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }

  // With no database and no email, the request would vanish while the customer
  // believes it was sent.
  if (!isRedisConfigured() && !process.env.RESEND_API_KEY && !memoryFallbackAllowed()) {
    return NextResponse.json(
      { error: `We can't take requests online right now. Please email ${settings.supportEmail} or call ${settings.supportPhone}.` },
      { status: 503 }
    );
  }

  const inquiry = await createPurchaseInquiry({
    email,
    name,
    items: validation.items,
    shippingAddress: body.shippingAddress,
    subtotal: validation.subtotal,
  });

  // Never block the customer's confirmation on SMS/email delivery. after()
  // keeps the Worker alive until they are sent; a bare promise would be dropped.
  after(() => dispatchInquirySubmittedNotification(inquiry));

  return NextResponse.json({ inquiry }, { status: 201 });
}
