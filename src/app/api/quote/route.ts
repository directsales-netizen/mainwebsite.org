import { NextResponse, type NextRequest } from 'next/server';
import { getProductById } from '@/lib/api';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import { getCatalogItem } from '@/lib/procurement/catalog';
import { submitQuote, validateQuoteInput, type QuoteLine } from '@/lib/quote/quote';
import { storeQuoteRequest } from '@/lib/quote/store';
import { getRequestIp } from '@/lib/admin/visitorIntel';
import { getCustomerSession } from '@/lib/customer/getSession';
import { notifyQuoteRequest } from '@/lib/quote/notifyQuote';

export const runtime = 'nodejs';

const quoteLimiter = createRateLimiter(5, 10 * 60 * 1000);

/**
 * Request/quote endpoint. Shop prices come from the server catalog.
 * Procurement catalog items are stored without a public price.
 * Quotes persist in D1 (`quote_requests`) whenever BOOKING_DB is bound,
 * including when QUOTE_HANDLER is unset. Local `next dev` uses a memory
 * fallback. Production without D1 returns 503 rather than a stub success.
 * After the request is stored, a notification email is sent to
 * directsales@premiumtechnoir.org. Email failure does not undo the stored request.
 */
export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? 'unknown';
  if (quoteLimiter.isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const parsed = validateQuoteInput(raw);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const lines: QuoteLine[] = [];
  for (const item of parsed.value.items) {
    if (item.catalogItemId) {
      const catalogItem = getCatalogItem(item.catalogItemId);
      if (!catalogItem) return NextResponse.json({ error: 'Unknown catalog item.' }, { status: 400 });
      lines.push({
        catalogItemId: catalogItem.id,
        title: catalogItem.name,
        price: 0,
        quantity: item.quantity,
      });
      continue;
    }
    const product = await getProductById(item.productId ?? '');
    if (!product) return NextResponse.json({ error: `Product ${item.productId} not found.` }, { status: 400 });
    lines.push({
      productId: product.id,
      title: product.title,
      price: product.price,
      quantity: item.quantity,
      availabilityRequest: product.stock < item.quantity,
    });
  }

  const session = await getCustomerSession();

  try {
    const result = await submitQuote(
      {
        mode: 'd1',
        storeInD1: async (data) => {
          const stored = await storeQuoteRequest(data);
          return { id: stored.id, reference: stored.reference };
        },
      },
      parsed.value,
      lines,
      { customerEmail: session?.sub }
    );

    if (result.stored) {
      await notifyQuoteRequest({
        reference: result.reference,
        quote: parsed.value,
        lines,
        origin: new URL(request.url).origin,
      });
    }

    return NextResponse.json(
      { ok: true, reference: result.reference, stored: result.stored, mode: result.mode },
      { status: 201 }
    );
  } catch (error) {
    console.error('[quote] store failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Quote requests are temporarily unavailable.' }, { status: 503 });
  }
}
