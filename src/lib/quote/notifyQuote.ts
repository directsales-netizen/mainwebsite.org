import { sendEmail } from '@/lib/email/resend';
import { COMPANY_EMAIL } from '@/lib/procurement/company';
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
 * Never throws. Missing RESEND_API_KEY is a no-op so local submissions still succeed.
 */
export async function notifyQuoteRequest(input: {
  reference: string;
  quote: QuoteInput;
  lines: QuoteLine[];
}): Promise<void> {
  try {
    const result = await sendEmail({
      to: COMPANY_EMAIL,
      subject: `Quote request ${input.reference} — ${input.quote.name}`,
      html: buildQuoteNotificationHtml(input),
    });
    if (!result.sent) {
      console.warn(`[quote] notification email was not sent (${result.reason}). The request remains stored.`);
    }
  } catch (error) {
    console.error('[quote] notification email failed', error instanceof Error ? error.name : 'unknown');
  }
}
