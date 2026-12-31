import { sendInboxNotification } from '@/lib/email/inboxNotify';
import type { QuoteInput, QuoteLine } from '@/lib/quote/quote';
import { formatQuoteLines } from '@/lib/quote/quote';

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

export function buildQuoteNotificationHtml(input: {
  reference: string;
  quote: QuoteInput;
  lines: QuoteLine[];
}): string {
  const rows: [string, string | undefined][] = [
    ['Reference', input.reference],
    ['Name', input.quote.name],
    ['Organization', input.quote.organization],
    ['Email', input.quote.email],
    ['Phone', input.quote.phone],
    ['Order frequency', input.quote.orderFrequency],
    ['Delivery location', input.quote.deliveryLocation],
    ['Needed by', input.quote.neededBy],
    ['Solicitation', input.quote.solicitationNumber],
  ];
  const rowsHtml = rows
    .filter(([, value]) => Boolean(value))
    .map(([label, value]) => `<tr><td><strong>${label}</strong></td><td>${escapeHtml(String(value))}</td></tr>`)
    .join('');
  const items = input.lines.length ? escapeHtml(formatQuoteLines(input.lines)) : 'No catalog line items.';
  const supplyList = input.quote.supplyList ? `<p><strong>Supply list:</strong></p><pre>${escapeHtml(input.quote.supplyList)}</pre>` : '';
  const notes = input.quote.notes ? `<p><strong>Notes:</strong></p><pre>${escapeHtml(input.quote.notes)}</pre>` : '';

  return `<p>A new procurement quote request was stored.</p>
<table border="1" cellpadding="6" style="border-collapse:collapse">${rowsHtml}</table>
<p><strong>Items:</strong></p>
<pre>${items}</pre>
${supplyList}
${notes}`;
}

/**
 * Notify the procurement inbox after a quote is already stored.
 * Never throws. A missing Cloudflare EMAIL binding is a no-op so the stored request stays saved.
 */
export async function notifyQuoteRequest(input: {
  reference: string;
  quote: QuoteInput;
  lines: QuoteLine[];
  origin?: string;
}): Promise<void> {
  try {
    const result = await sendInboxNotification({
      kind: 'quote',
      name: input.quote.name,
      origin: input.origin,
      adminPath: '/admin/quote-requests',
      fields: [
        { label: 'Reference', value: input.reference },
        { label: 'Name', value: input.quote.name },
        { label: 'Organization', value: input.quote.organization },
        { label: 'Email', value: input.quote.email },
        { label: 'Phone', value: input.quote.phone },
        { label: 'Order frequency', value: input.quote.orderFrequency },
        { label: 'Delivery location', value: input.quote.deliveryLocation },
        { label: 'Needed by', value: input.quote.neededBy },
        { label: 'Solicitation', value: input.quote.solicitationNumber },
        { label: 'Items', value: input.lines.length ? formatQuoteLines(input.lines) : 'No catalog line items.' },
        { label: 'Supply list', value: input.quote.supplyList },
        { label: 'Notes', value: input.quote.notes },
      ],
    });
    if (!result.sent) {
      console.warn(`[quote] notification email was not sent (${result.reason}). The request remains stored.`);
    }
  } catch (error) {
    console.error('[quote] notification email failed', error instanceof Error ? error.name : 'unknown');
  }
}
