import { type NextRequest } from 'next/server';
import { requireSuperAdminSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { createApprovedQuote, getApprovedQuote, replaceApprovedQuote } from '@/lib/checkout/approvedQuotes';
import { dollarsToCents, formatUsdFromCents } from '@/lib/stripe/money';
import { stripeJson } from '@/lib/stripe/guard';
import { requireStripeConfigured } from '@/lib/stripe/client';

export const runtime = 'nodejs';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Creates or voids an approved quote. The amount is stored here and is the only
 * amount /api/stripe/payment-link will charge. This route does not call Stripe.
 */
export async function POST(request: NextRequest) {
  const { session, response } = await requireSuperAdminSessionWithOtp();
  if (!session) return response;

  let body: { organization?: unknown; contactName?: unknown; email?: unknown; description?: unknown; amount?: unknown };
  try {
    body = await request.json();
  } catch {
    return stripeJson({ error: 'Invalid request.' }, 400);
  }

  const organization = typeof body.organization === 'string' ? body.organization.trim().slice(0, 120) : '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 80) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 200) : '';
  const amountCents = dollarsToCents(body.amount);

  if (!organization || !contactName || !description) {
    return stripeJson({ error: 'Organization, contact name, and a description of the work are required.' }, 400);
  }
  if (!EMAIL_PATTERN.test(email)) {
    return stripeJson({ error: 'A valid billing email is required.' }, 400);
  }
  if (amountCents === null) {
    return stripeJson({ error: 'Enter a quote total from $0.50 to $1,000,000.00, with at most two decimal places.' }, 400);
  }

  const quote = await createApprovedQuote({
    organization,
    contactName,
    email,
    description,
    amountCents,
    createdBy: session.sub,
  });
  await logActivity({
    actor: session.sub,
    action: 'create',
    target: `quote ${quote.reference}`,
    detail: `${organization} — ${formatUsdFromCents(amountCents)} — ${email}`,
  });
  return stripeJson({ quote }, 201);
}

export async function PATCH(request: NextRequest) {
  const { session, response } = await requireSuperAdminSessionWithOtp();
  if (!session) return response;

  let body: { reference?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return stripeJson({ error: 'Invalid request.' }, 400);
  }

  if (body.action !== 'void' || typeof body.reference !== 'string') {
    return stripeJson({ error: 'Unknown action.' }, 400);
  }

  const quote = await getApprovedQuote(body.reference);
  if (!quote) return stripeJson({ error: 'Quote not found.' }, 404);
  if (quote.status === 'paid') return stripeJson({ error: 'A paid quote cannot be voided.' }, 409);
  if (quote.status === 'void') return stripeJson({ quote }, 200);

  // Close an open payment page first, so a voided quote can't still be paid.
  if (quote.checkoutSessionId) {
    const { stripe } = requireStripeConfigured();
    try {
      if (!stripe) throw new Error('Stripe is not configured.');
      const checkout = await stripe.checkout.sessions.retrieve(quote.checkoutSessionId);
      if (checkout.status === 'complete') {
        return stripeJson({ error: 'The customer has already submitted payment for this quote.' }, 409);
      }
      if (checkout.status === 'open') await stripe.checkout.sessions.expire(checkout.id);
    } catch (error) {
      console.error('[quotes] Could not close the open payment page:', error);
      return stripeJson({ error: "This quote's payment page couldn't be closed, so it was not voided. Please try again." }, 502);
    }
  }

  const updated = { ...quote, status: 'void' as const };
  await replaceApprovedQuote(updated);
  await logActivity({ actor: session.sub, action: 'void', target: `quote ${quote.reference}`, detail: quote.organization });
  return stripeJson({ quote: updated }, 200);
}
