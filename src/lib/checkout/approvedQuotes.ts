import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';

export type ApprovedQuoteStatus = 'approved' | 'paid' | 'void';

export interface ApprovedQuote {
  reference: string;
  email: string;
  contactName: string;
  organization: string;
  description: string;
  /** Server-side amount in cents. Never taken from the customer payment request. */
  amountCents: number;
  currency: 'usd';
  status: ApprovedQuoteStatus;
  createdAt: string;
  createdBy: string;
  paidAt?: string;
  /** Open Checkout Session, reused so a double-click does not create a second charge. */
  checkoutSessionId?: string;
}

export interface CreateApprovedQuoteInput {
  email: string;
  contactName: string;
  organization: string;
  description: string;
  amountCents: number;
  createdBy: string;
}

const QUOTES = globalSingleton('approvedQuotes', (): Map<string, ApprovedQuote> => new Map());
const INDEX_KEY = 'quotes:index';

function itemKey(reference: string): string {
  return `quotes:item:${reference}`;
}

const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newQuoteReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let code = '';
  for (const byte of bytes) code += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  return `PTN-${code}`;
}

async function writeQuote(quote: ApprovedQuote, addToIndex: boolean): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(itemKey(quote.reference), quote);
    if (addToIndex) await redis.lpush(INDEX_KEY, quote.reference);
    return;
  }
  console.warn('[quotes] Redis is not configured — approved quotes are stored in memory only and may be lost. See src/lib/redis.ts.');
  QUOTES.set(quote.reference, quote);
}

export async function createApprovedQuote(input: CreateApprovedQuoteInput): Promise<ApprovedQuote> {
  const quote: ApprovedQuote = {
    reference: newQuoteReference(),
    email: input.email.trim().toLowerCase(),
    contactName: input.contactName.trim(),
    organization: input.organization.trim(),
    description: input.description.trim(),
    amountCents: input.amountCents,
    currency: 'usd',
    status: 'approved',
    createdAt: new Date().toISOString(),
    createdBy: input.createdBy,
  };
  await writeQuote(quote, true);
  return quote;
}

export async function getApprovedQuote(reference: string): Promise<ApprovedQuote | null> {
  const key = reference.trim().toUpperCase();
  if (!key) return null;
  if (isRedisConfigured()) {
    return (await redis.get<ApprovedQuote>(itemKey(key))) ?? null;
  }
  return QUOTES.get(key) ?? null;
}

export async function replaceApprovedQuote(quote: ApprovedQuote): Promise<void> {
  await writeQuote(quote, false);
}

export async function listApprovedQuotes(): Promise<ApprovedQuote[]> {
  if (isRedisConfigured()) {
    const references = await redis.lrange<string>(INDEX_KEY, 0, 99);
    if (references.length === 0) return [];
    const items = await redis.mget<(ApprovedQuote | null)[]>(...references.map(itemKey));
    return items.filter((item): item is ApprovedQuote => item !== null);
  }
  return [...QUOTES.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/** Idempotent. A void quote is not marked paid. */
export async function markApprovedQuotePaid(reference: string): Promise<void> {
  const quote = await getApprovedQuote(reference);
  if (!quote || quote.status !== 'approved') return;
  await replaceApprovedQuote({ ...quote, status: 'paid', paidAt: new Date().toISOString() });
}
