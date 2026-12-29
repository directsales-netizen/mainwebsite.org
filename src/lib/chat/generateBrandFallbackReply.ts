import type { BusinessSettings } from '@/types/admin';
import type { ChatRole, ConversationContext, ReplyEvent } from '@/types/chat';

interface ConversationTurn {
  role: ChatRole;
  text: string;
}

interface BrandFallbackOptions {
  conversation: ConversationTurn[];
  context: ConversationContext;
  settings: BusinessSettings;
  paymentMethods: string[];
  signal: AbortSignal;
}

function latestUserText(conversation: ConversationTurn[]): string {
  return [...conversation].reverse().find((turn) => turn.role === 'user')?.text.trim() ?? '';
}

async function* textEvents(text: string, signal: AbortSignal): AsyncGenerator<ReplyEvent> {
  const words = text.split(' ');
  for (let index = 0; index < words.length; index += 5) {
    if (signal.aborted) return;
    const delta = words.slice(index, index + 5).join(' ') + (index + 5 < words.length ? ' ' : '');
    yield { type: 'text-delta', delta };
  }
}

async function* complete(
  text: string,
  context: ConversationContext,
  signal: AbortSignal,
  events: ReplyEvent[] = [],
): AsyncGenerator<ReplyEvent> {
  yield* textEvents(text, signal);
  for (const event of events) yield event;
  yield { type: 'context', context };
  yield { type: 'done' };
}

/**
 * Procurement-safe coverage when the hosted model is not configured.
 * Does not mention consumer electronics, personal names, prices, or suppliers.
 */
export async function* generateBrandFallbackReply({
  conversation,
  context,
  settings,
  signal,
}: BrandFallbackOptions): AsyncGenerator<ReplyEvent> {
  const message = latestUserText(conversation);

  if (/\b(human|person|representative|agent|manager|angry|frustrated)\b/i.test(message)) {
    yield* complete(
      `I will flag this for the Premium TechNoir team. You can also email ${settings.supportEmail} or call ${settings.supportPhone}.`,
      context,
      signal,
      [{ type: 'escalate', reason: 'customer-requested-human-support' }],
    );
    return;
  }

  if (/\b(hello|hi|hey)\b/i.test(message) && message.split(/\s+/).length <= 6) {
    yield* complete(
      'Hi. I can help with commercial and institutional procurement, supply lists, and written quotes. What do you need sourced?',
      context,
      signal,
      [{ type: 'quick-replies', options: ['Request a quote', 'Send a supply list', 'How to buy', 'Company documents'] }],
    );
    return;
  }

  if (/\b(w-?9|capability statement|document)\b/i.test(message)) {
    yield* complete(
      'A W-9 and Capability Statement are available on request. Email directsales@premiumtechnoir.org, or submit the request with your quote at /quote.',
      context,
      signal,
    );
    return;
  }

  if (/\b(purchase card|gpc|p-card|net terms|purchase order|invoice|how to buy|pay)\b/i.test(message)) {
    yield* complete(
      'Buyers start with a written quote. After approval, purchase cards are accepted up to $15,000. Purchase orders, invoices, and net terms are also available, with timing stated on the quote. Submit the request at /quote.',
      context,
      signal,
      [{ type: 'quick-replies', options: ['Request a quote', 'How to buy'] }],
    );
    return;
  }

  if (/\b(quote|rfq|supply list|replenish|catalog|laboratory|diagnostic|safety|industrial|agency|equipment)\b/i.test(message)) {
    yield* complete(
      'Premium TechNoir quotes laboratory and clinical consumables, cleanroom and controlled-environment supplies, diagnostic and screening supplies, commercial and institutional operations supplies, and custom multi-item sourcing. Send the specification or supply list at /quote. Public prices are not listed.',
      context,
      signal,
      [{ type: 'quick-replies', options: ['Open the quote form', 'View the catalog'] }],
    );
    return;
  }

  if (/\b(contact|email|phone|location|hialeah)\b/i.test(message)) {
    yield* complete(
      `Premium TechNoir LLC is in Hialeah, FL 33012. Email ${settings.supportEmail} or call ${settings.supportPhone}. For an RFQ or supply list, use /quote.`,
      context,
      signal,
    );
    return;
  }

  yield* complete(
    'I can help with procurement quotes, supply lists, purchase cards, and company documents. Submit an RFQ or supply list at /quote.',
    context,
    signal,
    [{ type: 'quick-replies', options: ['Request a quote', 'How to buy', 'Contact'] }],
  );
}
