import type { VisitorRequest, NotificationDelivery, DeliveryStatus } from '@/types/admin';
import { sendInboxNotification } from '@/lib/email/inboxNotify';
import { sendSms } from '@/lib/sms/vonage';
import { REQUEST_KIND_LABELS } from './requestLabels';
import { recordDelivery } from './requests';

function summarizeForSms(request: VisitorRequest): string {
  const who = request.clientName ?? request.email ?? request.phone ?? 'A visitor';
  return `Premium TechNoir: ${who} submitted a ${REQUEST_KIND_LABELS[request.kind]} (${request.id}). "${request.message.slice(0, 100)}"`;
}

interface SendOutcome {
  sent: boolean;
  reason?: 'not-configured' | 'send-failed';
}

/** Up to 2 attempts per channel; "not-configured" never retries (retrying can't fix a missing API key). */
async function withRetry(send: () => Promise<SendOutcome>): Promise<{ status: DeliveryStatus; attempts: number; error?: string }> {
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await send();
    if (result.sent) return { status: 'sent', attempts: attempt };
    if (result.reason === 'not-configured') return { status: 'not_configured', attempts: attempt };
    if (attempt === maxAttempts) return { status: 'failed', attempts: attempt, error: 'send-failed after retry' };
  }
  return { status: 'failed', attempts: maxAttempts, error: 'send-failed after retry' };
}

/**
 * Fires SMS + email in parallel (one channel failing never blocks the
 * other — Promise.allSettled, not Promise.all) and always records a
 * "dashboard" delivery, since creating the VisitorRequest already puts it
 * in the admin Requests inbox. Never throws — callers fire this without
 * awaiting if they don't want to block a customer-facing response.
 */
export async function dispatchRequestNotification(request: VisitorRequest, origin?: string): Promise<void> {
  const adminPhone = process.env.ADMIN_PHONE_NUMBER;
  const now = new Date().toISOString();

  const [emailResult, smsResult] = await Promise.allSettled([
    withRetry(async () => {
      const result = await sendInboxNotification({
        kind: 'contact',
        name: request.clientName ?? request.email ?? request.id,
        origin,
        adminPath: '/admin/requests',
        fields: [
          { label: 'Reference', value: request.id },
          { label: 'Type', value: REQUEST_KIND_LABELS[request.kind] },
          { label: 'Client name', value: request.clientName },
          { label: 'Company', value: request.companyName },
          { label: 'Email', value: request.email },
          { label: 'Phone', value: request.phone },
          { label: 'Source', value: request.source },
          { label: 'Message', value: request.message },
        ],
      });
      return result.sent ? { sent: true } : { sent: false, reason: result.reason };
    }),
    adminPhone ? withRetry(() => sendSms(adminPhone, summarizeForSms(request))) : Promise.resolve({ status: 'not_configured' as const, attempts: 0 }),
  ]);

  const toDelivery = (channel: 'email' | 'sms', result: PromiseSettledResult<{ status: DeliveryStatus; attempts: number; error?: string }>): NotificationDelivery =>
    result.status === 'fulfilled'
      ? { channel, status: result.value.status, attempts: result.value.attempts, lastAttemptAt: now, error: result.value.error }
      : { channel, status: 'failed', attempts: 1, lastAttemptAt: now, error: String(result.reason) };

  await Promise.all([
    recordDelivery(request.id, toDelivery('email', emailResult)),
    recordDelivery(request.id, toDelivery('sms', smsResult)),
    recordDelivery(request.id, { channel: 'dashboard', status: 'sent', attempts: 1, lastAttemptAt: now }),
  ]);
}
