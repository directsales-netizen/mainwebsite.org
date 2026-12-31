import { type NextRequest } from 'next/server';
import { requireSuperAdminSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { createApprovedQuote, getApprovedQuote, replaceApprovedQuote } from '@/lib/checkout/approvedQuotes';
import { NextResponse } from 'next/server';
import { dollarsToCents, formatUsdFromCents } from '@/lib/money';

function json(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, { status });
}

export const runtime = 'nodejs';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Creates or voids an approved quote. The amount is stored here and is the only
 * amount stored on the approved quote. Payment is arranged manually.
 */
export async function POST(request: NextRequest) {
  const { session, response } = await requireSuperAdminSessionWithOtp();
  if (!session) return response;

  let body: { organization?: unknown; contactName?: unknown; email?: unknown; description?: unknown; amount?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const organization = typeof body.organization === 'string' ? body.organization.trim().slice(0, 120) : '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 80) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 200) : '';
  const amountCents = dollarsToCents(body.amount);

  if (!organization || !contactName || !description) {
    return json({ error: 'Organization, contact name, and a description of the work are required.' }, 400);
  }
  if (!EMAIL_PATTERN.test(email)) {
    return json({ error: 'A valid billing email is required.' }, 400);
  }
  if (amountCents === null) {
    return json({ error: 'Enter a quote total from $0.50 to $1,000,000.00, with at most two decimal places.' }, 400);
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
  return json({ quote }, 201);
}

export async function PATCH(request: NextRequest) {
  const { session, response } = await requireSuperAdminSessionWithOtp();
  if (!session) return response;

  let body: { reference?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  if (body.action !== 'void' || typeof body.reference !== 'string') {
    return json({ error: 'Unknown action.' }, 400);
  }

  const quote = await getApprovedQuote(body.reference);
  if (!quote) return json({ error: 'Quote not found.' }, 404);
  if (quote.status === 'paid') return json({ error: 'A paid quote cannot be voided.' }, 409);
  if (quote.status === 'void') return json({ quote }, 200);

  const updated = { ...quote, status: 'void' as const };
  await replaceApprovedQuote(updated);
  await logActivity({ actor: session.sub, action: 'void', target: `quote ${quote.reference}`, detail: quote.organization });
  return json({ quote: updated }, 200);
}
