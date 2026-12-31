import { SITE_URL } from '@/lib/site';

export const DEFAULT_NOTIFY_EMAIL = 'directsales@premiumtechnoir.org';
export const DEFAULT_NOTIFY_FROM_EMAIL = 'notifications@notify.premiumtechnoir.org';

export type InboxNotifyKind = 'quote' | 'contact' | 'signup' | 'plan' | 'membership';

export interface InboxNotifyField {
  label: string;
  value: string | undefined | null;
}

export interface InboxNotifyMessage {
  kind: InboxNotifyKind;
  name: string;
  fields: InboxNotifyField[];
  adminPath: string;
  origin?: string;
  note?: string;
}

export interface EmailBinding {
  send(message: {
    to: string;
    from: string | { email: string; name: string };
    subject: string;
    html: string;
    text: string;
  }): Promise<unknown>;
}

const SUBJECT_PREFIX: Record<InboxNotifyKind, string> = {
  quote: 'New quote request',
  contact: 'New contact message',
  signup: 'New customer sign-up',
  plan: 'New plan request',
  membership: 'New monthly membership',
};

export function notifyRecipient(value: string | undefined | null = process.env.NOTIFY_EMAIL): string {
  const email = value?.trim().toLowerCase() ?? '';
  return email.includes('@') ? email : DEFAULT_NOTIFY_EMAIL;
}

export function notifyFromAddress(value: string | undefined | null = process.env.NOTIFY_FROM_EMAIL): string {
  const email = value?.trim().toLowerCase() ?? '';
  return email.includes('@') ? email : DEFAULT_NOTIFY_FROM_EMAIL;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

export function adminInboxUrl(adminPath: string, origin: string | undefined = process.env.NEXT_PUBLIC_SITE_URL || SITE_URL): string {
  const base = (origin || SITE_URL).replace(/\/+$/, '');
  const path = adminPath.startsWith('/') ? adminPath : `/${adminPath}`;
  return `${base}${path}`;
}

export function buildInboxNotification(message: InboxNotifyMessage): { subject: string; html: string; text: string; to: string } {
  const name = message.name.trim() || 'Unknown';
  const subject = `${SUBJECT_PREFIX[message.kind]} — ${name}`;
  const link = adminInboxUrl(message.adminPath, message.origin);
  const rows = message.fields.filter((field) => Boolean(field.value?.trim()));
  const htmlRows = rows
    .map((field) => `<tr><td><strong>${escapeHtml(field.label)}</strong></td><td>${escapeHtml(field.value!.trim())}</td></tr>`)
    .join('');
  const textRows = rows.map((field) => `${field.label}: ${field.value!.trim()}`).join('\n');
  const note = message.note?.trim() ?? '';
  const htmlNote = note ? `\n<p>${escapeHtml(note)}</p>` : '';
  const textNote = note ? `\n\n${note}` : '';

  return {
    to: notifyRecipient(),
    subject,
    html: `<p>${escapeHtml(subject)}</p>
<table border="1" cellpadding="6" style="border-collapse:collapse">${htmlRows}</table>${htmlNote}
<p><a href="${escapeHtml(link)}">Open this item in the admin inbox</a></p>
<p>${escapeHtml(link)}</p>`,
    text: `${subject}\n\n${textRows}${textNote}\n\nOpen this item in the admin inbox:\n${link}`,
  };
}

async function getEmailBinding(): Promise<EmailBinding | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const context = await getCloudflareContext({ async: true });
    const env = context.env as { EMAIL?: EmailBinding };
    return env.EMAIL ?? null;
  } catch {
    return null;
  }
}

/**
 * Sends an owner notification through the Cloudflare Email binding.
 * Never throws: a missing binding or a send failure is logged and ignored
 * so the saved submission is not rolled back.
 */
export async function sendInboxNotification(
  message: InboxNotifyMessage,
  binding: EmailBinding | null | undefined = undefined
): Promise<{ sent: boolean; reason?: 'not-configured' | 'send-failed' }> {
  const email = binding === undefined ? await getEmailBinding() : binding;
  if (!email) {
    console.warn('[notify] Cloudflare EMAIL binding is not configured — notification was not sent.');
    return { sent: false, reason: 'not-configured' };
  }

  const payload = buildInboxNotification(message);
  try {
    await email.send({
      to: payload.to,
      from: { email: notifyFromAddress(), name: 'Premium TechNoir' },
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });
    return { sent: true };
  } catch (error) {
    console.error('[notify] Cloudflare email send failed', error instanceof Error ? error.message : 'unknown');
    return { sent: false, reason: 'send-failed' };
  }
}
