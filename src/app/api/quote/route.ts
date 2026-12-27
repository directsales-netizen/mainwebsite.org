import { NextResponse, type NextRequest } from 'next/server';
import { getProductById } from '@/lib/api';
import { createVisitorRequest } from '@/lib/admin/requests';
import { dispatchRequestNotification } from '@/lib/admin/notifyRequest';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { isSameOriginRequest } from '@/lib/security/sameOrigin';
import {
  quoteStorageReady,
  resolveQuoteHandlerMode,
  submitQuote,
  validateQuoteInput,
  type QuoteLine,
} from '@/lib/quote/quote';
import { d1InsertQuoteRequest, getQuotesD1 } from '@/lib/quote/d1Store';
import { isRedisConfigured } from '@/lib/redis';
import { getRequestIp } from '@/lib/admin/visitorIntel';

export const runtime = 'nodejs';

const quoteLimiter = createRateLimiter(5, 10 * 60 * 1000);

/**
 * Request/quote endpoint. Prices come from the server catalog, never the client.
 * When Cloudflare D1 is bound (`QUOTES_DB` or `BOOKING_DB`), quotes are stored
 * durably in `quote_requests` and return `stored: true, mode: 'd1'`.
 * No email is sent by this code directly.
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
    const product = await getProductById(item.productId);
    if (!product) return NextResponse.json({ error: `Product ${item.productId} not found.` }, { status: 400 });
    if ((product.store ?? 'technoir') !== 'technoir') {
      return NextResponse.json({ error: `${product.title} is not sold in this store.` }, { status: 400 });
    }
    // Out-of-stock (or short-stock) items are accepted and labelled as availability requests.
    lines.push({
      productId: product.id,
      title: product.title,
      price: product.price,
      quantity: item.quantity,
      availabilityRequest: product.stock < item.quantity,
    });
  }

  const d1 = await getQuotesD1();
  const mode = resolveQuoteHandlerMode(process.env.QUOTE_HANDLER, { d1Available: Boolean(d1) });
  if (
    !quoteStorageReady(mode, {
      production: process.env.NODE_ENV === 'production',
      durableStorage: isRedisConfigured(),
      d1Available: Boolean(d1),
    })
  ) {
    console.error(`[quote] Refusing ${mode} handler in production without durable storage.`);
    return NextResponse.json({ error: 'Quote requests are temporarily unavailable.' }, { status: 503 });
  }

  const result = await submitQuote(
    {
      mode,
      storeInD1: d1 ? (data) => d1InsertQuoteRequest(d1, data) : undefined,
      createRequest: (data) =>
        createVisitorRequest({
          kind: 'quote',
          clientName: data.name,
          email: data.email,
          phone: data.phone,
          source: '/checkout (quote fallback)',
          message: data.message,
        }),
      notify: async (created) => {
        await dispatchRequestNotification(created as Parameters<typeof dispatchRequestNotification>[0]);
      },
    },
    parsed.value,
    lines
  );

  return NextResponse.json(
    { ok: true, reference: result.reference, stored: result.stored, mode: result.mode },
    { status: 201 }
  );
}
