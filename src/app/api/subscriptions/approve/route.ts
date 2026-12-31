import { NextResponse, type NextRequest } from 'next/server';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { paypalFetch, requirePayPalConfigured } from '@/lib/paypal/client';
import { isMembershipTierId, membershipTier, paypalPlanId, tierIdForPlanId } from '@/lib/memberships/plans';
import { getMembershipSubscription, saveMembershipSubscription } from '@/lib/memberships/store';
import { createVisitorRequest } from '@/lib/admin/requests';
import { sendInboxNotification } from '@/lib/email/inboxNotify';

export const runtime = 'nodejs';

const limiter = createRateLimiter(8, 10 * 60 * 1000);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBSCRIPTION_PATTERN = /^I-[A-Z0-9]+$/;

interface PayPalSubscription {
  id?: string;
  status?: string;
  plan_id?: string;
  subscriber?: { email_address?: string; name?: { given_name?: string; surname?: string } };
}

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (limiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const configured = requirePayPalConfigured();
  if (!configured.ok) return configured.response;

  let body: { subscriptionId?: unknown; tier?: unknown; email?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const subscriptionId = typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : '';
  const tierId = typeof body.tier === 'string' ? body.tier.trim() : '';
  const submittedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!SUBSCRIPTION_PATTERN.test(subscriptionId)) {
    return NextResponse.json({ error: 'A PayPal subscription ID is required.' }, { status: 400 });
  }
  if (!isMembershipTierId(tierId)) {
    return NextResponse.json({ error: 'Choose Intro, Business, or Complete.' }, { status: 400 });
  }
  if (!EMAIL_PATTERN.test(submittedEmail)) {
    return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
  }

  const expectedPlanId = paypalPlanId(tierId);
  if (!expectedPlanId) {
    return NextResponse.json({ error: 'Monthly billing is not configured for this plan.' }, { status: 503 });
  }

  const existing = await getMembershipSubscription(subscriptionId);
  if (existing) {
    return NextResponse.json({ ok: true, id: existing.id, status: existing.status, requestId: existing.requestId ?? null });
  }

  let remote: PayPalSubscription;
  try {
    remote = await paypalFetch<PayPalSubscription>(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`);
  } catch (error) {
    console.error('[memberships] PayPal subscription lookup failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Unable to confirm this subscription with PayPal.' }, { status: 502 });
  }

  if (remote.plan_id !== expectedPlanId || tierIdForPlanId(remote.plan_id ?? '') !== tierId) {
    return NextResponse.json({ error: 'This subscription does not match the selected plan.' }, { status: 409 });
  }
  if (remote.status !== 'ACTIVE' && remote.status !== 'APPROVED') {
    return NextResponse.json({ error: 'PayPal has not activated this subscription.' }, { status: 409 });
  }

  const tier = membershipTier(tierId)!;
  const email = remote.subscriber?.email_address?.trim().toLowerCase() || submittedEmail;
  const name = [remote.subscriber?.name?.given_name, remote.subscriber?.name?.surname].filter(Boolean).join(' ') || email;
  const now = new Date().toISOString();

  try {
    const inbox = await createVisitorRequest({
      kind: 'sales',
      clientName: name,
      email,
      source: '/services/ai-websites',
      message: `Monthly membership approved. Tier: ${tier.name}. Monthly price: $${tier.monthlyUsd}. PayPal subscription ID: ${subscriptionId}. Status: active.`,
    });

    await saveMembershipSubscription({
      id: subscriptionId,
      tier: tierId,
      email,
      status: 'active',
      requestId: inbox.id,
      createdAt: now,
      updatedAt: now,
    });

    try {
      const notified = await sendInboxNotification({
        kind: 'membership',
        name,
        origin: new URL(request.url).origin,
        adminPath: '/admin/requests',
        fields: [
          { label: 'Inbox item', value: inbox.id },
          { label: 'Tier', value: tier.name },
          { label: 'Monthly price', value: `$${tier.monthlyUsd}` },
          { label: 'Email', value: email },
          { label: 'PayPal subscription ID', value: subscriptionId },
          { label: 'Status', value: 'active' },
        ],
      });
      if (!notified.sent) {
        console.warn(`[memberships] notification email was not sent (${notified.reason}). The subscription remains stored.`);
      }
    } catch (error) {
      console.error('[memberships] notification failed', error instanceof Error ? error.name : 'unknown');
    }

    return NextResponse.json({ ok: true, id: subscriptionId, status: 'active', requestId: inbox.id });
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: 'Subscription storage is not configured.' }, { status: 503 });
    }
    throw error;
  }
}
