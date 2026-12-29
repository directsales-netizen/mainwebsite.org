/**
 * Durable quote-request storage.
 *
 * Production / Worker: Cloudflare D1 (`BOOKING_DB` or `QUOTES_DB`).
 * Local `next dev` only: in-memory fallback so the quote form can be exercised
 * without a paid service. Production never uses the memory path.
 */

import { globalSingleton } from '@/lib/globalStore';
import { memoryFallbackAllowed } from '@/lib/durable/errors';
import {
  d1InsertQuoteRequest,
  d1ListQuoteRequests,
  getQuotesD1,
  type QuoteRequestRecord,
} from '@/lib/quote/d1Store';
import type { D1QuoteStoreInput } from '@/lib/quote/quote';

const MEMORY_QUOTES = globalSingleton('quoteRequests', (): QuoteRequestRecord[] => []);

export async function quotesD1Available(): Promise<boolean> {
  return Boolean(await getQuotesD1());
}

export async function storeQuoteRequest(input: D1QuoteStoreInput): Promise<QuoteRequestRecord> {
  const db = await getQuotesD1();
  if (db) return d1InsertQuoteRequest(db, input);

  if (!memoryFallbackAllowed()) {
    throw new Error('Quote storage is not configured.');
  }

  const now = new Date();
  const record: QuoteRequestRecord = {
    id: crypto.randomUUID(),
    reference: `QTE-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`,
    name: input.name,
    email: input.email,
    phone: input.phone ?? null,
    notes: input.notes ?? null,
    items: input.items,
    subtotalCents: input.subtotalCents,
    message: input.message,
    source: input.source ?? '/api/quote',
    status: 'pending',
    createdAt: now.toISOString(),
    organization: input.organization ?? null,
    solicitationNumber: input.solicitationNumber ?? null,
    deliveryLocation: input.deliveryLocation ?? null,
    neededBy: input.neededBy ?? null,
    orderFrequency: input.orderFrequency ?? null,
    supplyList: input.supplyList ?? null,
    customerEmail: input.customerEmail ?? null,
  };
  MEMORY_QUOTES.unshift(record);
  return record;
}

export async function listQuoteRequests(limit = 100): Promise<QuoteRequestRecord[]> {
  const db = await getQuotesD1();
  if (db) return d1ListQuoteRequests(db, limit);
  if (!memoryFallbackAllowed()) return [];
  return MEMORY_QUOTES.slice(0, Math.max(1, Math.min(200, limit)));
}
