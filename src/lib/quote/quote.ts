/**
 * Request/quote form logic: validation, message formatting, a mailto link
 * (last-resort path that needs no backend), and a pluggable submit handler.
 * Pure + dependency-injected; no real email is sent from here.
 *
 * Handlers (env QUOTE_HANDLER):
 *   d1            default when Cloudflare D1 is bound. Stores the quote
 *                 durably in the `quote_requests` table and returns stored: true.
 *                 An unset QUOTE_HANDLER uses this path whenever D1 is available.
 *   request-queue stores a 'quote' VisitorRequest via the existing
 *                 createVisitorRequest and fires the existing notification.
 *   stub          validates and returns a reference; stores and sends NOTHING.
 *                 Local/dev only. Production refuses stub when D1 is bound,
 *                 and refuses stub entirely in production.
 */

import { getCatalogItem } from '@/lib/procurement/catalog';

export const SUPPORT_EMAIL_DEFAULT = 'directsales@premiumtechnoir.org';

export interface QuoteItemInput {
  productId?: string;
  catalogItemId?: string;
  quantity: number;
}

export interface QuoteInput {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  organization?: string;
  solicitationNumber?: string;
  deliveryLocation?: string;
  neededBy?: string;
  orderFrequency?: string;
  supplyList?: string;
  items: QuoteItemInput[];
}

export type QuoteValidation = { ok: true; value: QuoteInput } | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function validateQuoteInput(body: unknown): QuoteValidation {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request.' };
  const b = body as Record<string, unknown>;

  if (typeof b.website === 'string' && b.website.trim() !== '') return { ok: false, error: 'Invalid request.' };

  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (name === '' || name.length > 120) return { ok: false, error: 'Your name is required.' };

  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return { ok: false, error: 'A valid email address is required.' };

  const phone = clip(b.phone, 30);
  const notes = clip(b.notes, 2000);
  const organization = clip(b.organization, 160);
  const solicitationNumber = clip(b.solicitationNumber, 80);
  const deliveryLocation = clip(b.deliveryLocation, 240);
  const neededBy = clip(b.neededBy, 40);
  const orderFrequency = clip(b.orderFrequency, 80);
  const supplyList = clip(b.supplyList, 4000);

  const rawItems = Array.isArray(b.items) ? b.items : [];
  if (rawItems.length === 0 && !supplyList) {
    return { ok: false, error: 'Add at least one item or a supply list.' };
  }
  if (rawItems.length > 50) return { ok: false, error: 'Too many line items.' };

  const merged = new Map<string, QuoteItemInput>();
  for (const raw of rawItems) {
    const item = raw as Record<string, unknown> | null;
    const productId = item && typeof item.productId === 'string' ? item.productId.trim() : '';
    const catalogItemId = item && typeof item.catalogItemId === 'string' ? item.catalogItemId.trim() : '';
    const qty = item && typeof item.quantity === 'number' ? item.quantity : NaN;
    const maxQty = catalogItemId ? 10000 : 99;
    if ((!productId && !catalogItemId) || !Number.isInteger(qty) || qty < 1 || qty > maxQty) {
      return { ok: false, error: 'Invalid line item.' };
    }
    if (catalogItemId && !getCatalogItem(catalogItemId)) {
      return { ok: false, error: 'Unknown catalog item.' };
    }
    const key = catalogItemId ? `catalog:${catalogItemId}` : `product:${productId}`;
    const existing = merged.get(key);
    const nextQty = Math.min(maxQty, (existing?.quantity ?? 0) + qty);
    merged.set(key, catalogItemId ? { catalogItemId, quantity: nextQty } : { productId, quantity: nextQty });
  }

  return {
    ok: true,
    value: {
      name,
      email,
      phone: phone || undefined,
      notes: notes || undefined,
      organization: organization || undefined,
      solicitationNumber: solicitationNumber || undefined,
      deliveryLocation: deliveryLocation || undefined,
      neededBy: neededBy || undefined,
      orderFrequency: orderFrequency || undefined,
      supplyList: supplyList || undefined,
      items: [...merged.values()],
    },
  };
}

export interface QuoteLine {
  productId?: string;
  catalogItemId?: string;
  title: string;
  price: number;
  quantity: number;
  availabilityRequest?: boolean;
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function quoteSubtotalCents(lines: QuoteLine[]): number {
  return lines.reduce((sum, l) => sum + Math.round(l.price * 100) * l.quantity, 0);
}

export function formatQuoteLines(lines: QuoteLine[]): string {
  const priced = lines.some((l) => l.price > 0);
  const rows = lines.map((l) => {
    if (!priced || l.catalogItemId) {
      return `- ${l.quantity} x ${l.title} (price on quote)`;
    }
    return `- ${l.quantity} x ${l.title} @ ${money(Math.round(l.price * 100))} = ${money(Math.round(l.price * 100) * l.quantity)}${l.availabilityRequest ? ' [availability request]' : ''}`;
  });
  if (!priced) return rows.join('\n');
  const totalCents = quoteSubtotalCents(lines);
  return `${rows.join('\n')}\nEstimated subtotal: ${money(totalCents)} (confirmed on quote)`;
}

export function formatQuoteMessage(input: Pick<QuoteInput, 'notes' | 'organization' | 'solicitationNumber' | 'deliveryLocation' | 'neededBy' | 'orderFrequency' | 'supplyList'>, lines: QuoteLine[]): string {
  const catalogOnly = lines.every((l) => Boolean(l.catalogItemId) || l.price === 0);
  const header = catalogOnly
    ? 'Procurement quote request from the website.'
    : lines.some((l) => l.availabilityRequest)
      ? 'Quote request from the website cart (includes availability request items: not currently in stock).'
      : 'Quote request from the website cart.';
  const extras = [
    input.organization ? `Organization: ${input.organization}` : null,
    input.solicitationNumber ? `Solicitation: ${input.solicitationNumber}` : null,
    input.deliveryLocation ? `Delivery location: ${input.deliveryLocation}` : null,
    input.neededBy ? `Needed by: ${input.neededBy}` : null,
    input.orderFrequency ? `Order frequency: ${input.orderFrequency}` : null,
    input.supplyList ? `Supply list:\n${input.supplyList}` : null,
  ].filter(Boolean);
  const lineBlock = lines.length ? formatQuoteLines(lines) : 'No catalog line items. See the supply list.';
  return `${header}\n\n${lineBlock}${extras.length ? `\n\n${extras.join('\n')}` : ''}${input.notes ? `\n\nCustomer notes: ${input.notes}` : ''}`;
}

export function buildMailtoLink(lines: QuoteLine[], supportEmail = SUPPORT_EMAIL_DEFAULT): string {
  const subject = 'Quote request from premiumtechnoir.org cart';
  const body = `Hello,\n\nI would like a quote for:\n\n${formatQuoteLines(lines)}\n\nThank you.`;
  return `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export type QuoteHandlerMode = 'd1' | 'request-queue' | 'stub';

export function quoteStorageReady(
  mode: QuoteHandlerMode,
  env: { production: boolean; durableStorage: boolean; d1Available?: boolean }
): boolean {
  if (mode === 'd1') return Boolean(env.d1Available);
  if (mode === 'request-queue') return !env.production || env.durableStorage;
  return !env.production;
}

export function resolveQuoteHandlerMode(
  value: string | undefined,
  options: { d1Available?: boolean } = {}
): QuoteHandlerMode {
  const normalized = (value ?? '').trim().toLowerCase();
  if (options.d1Available) {
    if (normalized === 'request-queue') return 'request-queue';
    return 'd1';
  }
  if (normalized === 'd1') return 'd1';
  if (normalized === 'request-queue') return 'request-queue';
  if (normalized === 'stub') return 'stub';
  return 'stub';
}

export interface D1QuoteStoreInput {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  organization?: string;
  solicitationNumber?: string;
  deliveryLocation?: string;
  neededBy?: string;
  orderFrequency?: string;
  supplyList?: string;
  customerEmail?: string;
  items: QuoteLine[];
  subtotalCents: number;
  message: string;
  source?: string;
}

export interface QuoteSubmitDeps {
  mode: QuoteHandlerMode;
  storeInD1?: (data: D1QuoteStoreInput) => Promise<{ id: string; reference: string }>;
  createRequest?: (data: { name: string; email: string; phone?: string; message: string }) => Promise<{ id: string }>;
  notify?: (request: { id: string }) => Promise<void>;
  randomId?: () => string;
}

export interface QuoteSubmitResult {
  reference: string;
  mode: QuoteHandlerMode;
  stored: boolean;
}

export async function submitQuote(
  deps: QuoteSubmitDeps,
  input: QuoteInput,
  lines: QuoteLine[],
  extras: { customerEmail?: string } = {}
): Promise<QuoteSubmitResult> {
  if (deps.mode === 'd1') {
    if (!deps.storeInD1) throw new Error('d1 handler requires storeInD1.');
    const created = await deps.storeInD1({
      name: input.name,
      email: input.email,
      phone: input.phone,
      notes: input.notes,
      organization: input.organization,
      solicitationNumber: input.solicitationNumber,
      deliveryLocation: input.deliveryLocation,
      neededBy: input.neededBy,
      orderFrequency: input.orderFrequency,
      supplyList: input.supplyList,
      customerEmail: extras.customerEmail,
      items: lines,
      subtotalCents: quoteSubtotalCents(lines),
      message: formatQuoteMessage(input, lines),
      source: '/api/quote',
    });
    return { reference: created.reference, mode: 'd1', stored: true };
  }
  if (deps.mode === 'request-queue') {
    if (!deps.createRequest) throw new Error('request-queue handler requires createRequest.');
    const created = await deps.createRequest({
      name: input.name,
      email: input.email,
      phone: input.phone,
      message: formatQuoteMessage(input, lines),
    });
    await deps.notify?.(created);
    return { reference: created.id, mode: 'request-queue', stored: true };
  }
  const suffix = (deps.randomId ?? (() => Math.random().toString(36).slice(2, 8).toUpperCase()))();
  return { reference: `QUOTE-STUB-${suffix}`, mode: 'stub', stored: false };
}
