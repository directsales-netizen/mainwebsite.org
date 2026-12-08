/**
 * Normalizes a Paysafe webhook body into the few fields fulfillment needs.
 *
 * Paysafe documents the event names (PAYMENT_COMPLETED, PAYMENT_FAILED,
 * REFUND_COMPLETED, PAYMENT_HANDLE_COMPLETED, …) at
 * https://developer.paysafe.com/en/api-docs/paysafe-checkout/webhook-events/
 * and a resource sample (accountId, id, merchantRefNum, amount, currencyCode,
 * type, status) at .../payments-api/configure-webhooks/, but not the exact
 * envelope that carries the event name. So this accepts both shapes:
 *   { eventType|eventName|topic|type: "PAYMENT_COMPLETED", payload: {...resource} }
 *   { ...resource }   (flat)
 * and refuses to treat anything as a completed payment unless it is clearly a
 * PAYMENT (not a PAYMENT_HANDLE, which "completes" when the token is used,
 * before money moves).
 *
 * Self-contained (no app imports) so it can be unit-tested directly.
 */

export interface PaysafeWebhookSummary {
  /** Stable id for de-duplicating redeliveries. */
  eventKey: string;
  /** e.g. PAYMENT_COMPLETED; derived from the resource when the envelope has no name. */
  eventName: string;
  kind: 'payment_completed' | 'payment_failed' | 'refund_completed' | 'other';
  merchantRefNum?: string;
  paymentId?: string;
  amount?: number;
  currencyCode?: string;
}

type Json = Record<string, unknown>;

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

export function summarizePaysafeWebhook(body: unknown): PaysafeWebhookSummary | null {
  if (!body || typeof body !== 'object') return null;
  const envelope = body as Json;
  const resource = (envelope.payload && typeof envelope.payload === 'object' ? envelope.payload : envelope) as Json;

  const declaredName = str(envelope.eventType) ?? str(envelope.eventName) ?? str(envelope.topic);
  const resourceType = (str(resource.type) ?? '').toUpperCase();
  const status = (str(resource.status) ?? '').toUpperCase();

  // Fall back to <TYPE>_<STATUS> only when the resource says what it is.
  const eventName = (declaredName ?? (resourceType && status ? `${resourceType}_${status}` : '')).toUpperCase();
  if (!eventName) return null;

  const resourceId = str(resource.id);
  const eventKey = `${str(envelope.id) ?? resourceId ?? 'unknown'}:${eventName}`;

  const isHandle = eventName.startsWith('PAYMENT_HANDLE') || resourceType === 'PAYMENT_HANDLE';

  let kind: PaysafeWebhookSummary['kind'] = 'other';
  if (!isHandle && eventName === 'PAYMENT_COMPLETED' && (status === '' || status === 'COMPLETED')) kind = 'payment_completed';
  else if (!isHandle && (eventName === 'PAYMENT_FAILED' || eventName === 'PAYMENT_CANCELLED')) kind = 'payment_failed';
  else if (eventName === 'REFUND_COMPLETED') kind = 'refund_completed';

  const amount = resource.amount === undefined ? undefined : Number(resource.amount);

  return {
    eventKey,
    eventName,
    kind,
    merchantRefNum: str(resource.merchantRefNum),
    paymentId: resourceId,
    amount: Number.isFinite(amount) ? amount : undefined,
    currencyCode: str(resource.currencyCode)?.toUpperCase(),
  };
}
