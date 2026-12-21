/**
 * Request/quote form logic: validation, message formatting, a mailto link
 * (last-resort path that needs no backend), and a pluggable submit handler.
 * Pure + dependency-injected; no real email is sent from here.
 *
 * Handlers (env QUOTE_HANDLER):
 *   d1            (default when Cloudflare D1 is bound) stores the quote
 *                 durably in the `quote_requests` table and returns stored: true.
 *   request-queue stores a 'quote' VisitorRequest via the existing
 *                 createVisitorRequest and fires the existing notification.
 *   stub          validates and returns a reference; stores and sends NOTHING.
 *                 Safe for local dev/test when no durable store is bound.
 */

export const SUPPORT_EMAIL_DEFAULT = 'directsales@premiumtechnoir.org';

export interface QuoteItemInput {
  productId: string;
  quantity: number;
}

export interface QuoteInput {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  items: QuoteItemInput[];
}

export type QuoteValidation = { ok: true; value: QuoteInput } | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateQuoteInput(body: unknown): QuoteValidation {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request.' };
  const b = body as Record<string, unknown>;

  // Honeypot: real users never fill this hidden field.
  if (typeof b.website === 'string' && b.website.trim() !== '') return { ok: false, error: 'Invalid request.' };

  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (name === '' || name.length > 120) return { ok: false, error: 'Your name is required.' };

  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return { ok: false, error: 'A valid email address is required.' };

  const phone = typeof b.phone === 'string' ? b.phone.trim().slice(0, 30) : '';
  const notes = typeof b.notes === 'string' ? b.notes.trim().slice(0, 1000) : '';

  if (!Array.isArray(b.items) || b.items.length === 0) return { ok: false, error: 'Your cart is empty.' };
  if (b.items.length > 50) return { ok: false, error: 'Too many line items.' };

  const merged = new Map<string, number>();
  for (const raw of b.items) {
    const item = raw as Record<string, unknown> | null;
    const id = item && typeof item.productId === 'string' ? item.productId.trim() : '';
    const qty = item && typeof item.quantity === 'number' ? item.quantity : NaN;
    if (id === '' || !Number.isInteger(qty) || qty < 1 || qty > 99) return { ok: false, error: 'Invalid line item.' };
    merged.set(id, Math.min(99, (merged.get(id) ?? 0) + qty));
  }

  return {
    ok: true,
    value: {
      name,
      email,
      phone: phone || undefined,
      notes: notes || undefined,
      items: [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity })),
    },
  };
}

export interface QuoteLine {
  productId?: string;
  title: string;
  price: number;
  quantity: number;
  /** True when the requested quantity is not currently in stock: the line is an availability request, not a purchase. */
  availabilityRequest?: boolean;
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function quoteSubtotalCents(lines: QuoteLine[]): number {
  return lines.reduce((sum, l) => sum + Math.round(l.price * 100) * l.quantity, 0);
}

/** Plain-text cart summary (used in the staff message and the mailto body). */
export function formatQuoteLines(lines: QuoteLine[]): string {
  const rows = lines.map(
    (l) =>
      `- ${l.quantity} x ${l.title} @ ${money(Math.round(l.price * 100))} = ${money(Math.round(l.price * 100) * l.quantity)}${l.availabilityRequest ? ' [availability request]' : ''}`
  );
  const totalCents = quoteSubtotalCents(lines);
  return `${rows.join('\n')}\nEstimated subtotal: ${money(totalCents)} (confirmed on quote)`;
}

export function formatQuoteMessage(input: Pick<QuoteInput, 'notes'>, lines: QuoteLine[]): string {
  const header = lines.some((l) => l.availabilityRequest)
    ? 'Quote request from the website cart (includes availability request items: not currently in stock).'
    : 'Quote request from the website cart.';
  return `${header}\n\n${formatQuoteLines(lines)}${input.notes ? `\n\nCustomer notes: ${input.notes}` : ''}`;
}

/** Client-usable: opens the customer's own mail app; needs no backend and sends nothing by itself. */
export function buildMailtoLink(lines: QuoteLine[], supportEmail = SUPPORT_EMAIL_DEFAULT): string {
  const subject = 'Quote request from premiumtechnoir.org cart';
  const body = `Hello,\n\nI would like a quote for:\n\n${formatQuoteLines(lines)}\n\nThank you.`;
  return `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export type QuoteHandlerMode = 'd1' | 'request-queue' | 'stub';

/**
 * Whether a quote can be accepted in this environment.
 * - `d1` requires a bound Cloudflare D1 database.
 * - `request-queue` requires durable storage (Redis) in production.
 * - `stub` always works (it makes no delivery claim).
 */
export function quoteStorageReady(
  mode: QuoteHandlerMode,
  env: { production: boolean; durableStorage: boolean; d1Available?: boolean }
): boolean {
  if (mode === 'd1') return Boolean(env.d1Available);
  if (mode === 'request-queue') return !env.production || env.durableStorage;
  return true;
}

export function resolveQuoteHandlerMode(
  value: string | undefined,
  options: { d1Available?: boolean } = {}
): QuoteHandlerMode {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized === 'd1') return 'd1';
  if (normalized === 'request-queue') return 'request-queue';
  if (normalized === 'stub') return 'stub';
  return options.d1Available ? 'd1' : 'stub';
}

export interface D1QuoteStoreInput {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  items: QuoteLine[];
  subtotalCents: number;
  message: string;
  source?: string;
}

export interface QuoteSubmitDeps {
  mode: QuoteHandlerMode;
  /** d1 only: persist to Cloudflare D1; returns the stored reference id. */
  storeInD1?: (data: D1QuoteStoreInput) => Promise<{ id: string; reference: string }>;
  /** request-queue only: persist; returns the new reference id. */
  createRequest?: (data: { name: string; email: string; phone?: string; message: string }) => Promise<{ id: string }>;
  /** optional staff notification (must not throw). */
  notify?: (request: { id: string }) => Promise<void>;
  randomId?: () => string;
}

export interface QuoteSubmitResult {
  reference: string;
  mode: QuoteHandlerMode;
  /** True only when the request was stored durably for staff. False for stub: UI must not claim the team received it. */
  stored: boolean;
}

export async function submitQuote(
  deps: QuoteSubmitDeps,
  input: QuoteInput,
  lines: QuoteLine[]
): Promise<QuoteSubmitResult> {
  if (deps.mode === 'd1') {
    if (!deps.storeInD1) throw new Error('d1 handler requires storeInD1.');
    const created = await deps.storeInD1({
      name: input.name,
      email: input.email,
      phone: input.phone,
      notes: input.notes,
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
