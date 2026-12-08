import { getPendingCheckout, deletePendingCheckout } from '@/lib/checkout/pendingCheckouts';
import { claimEvent, hasProcessedEvent, releaseEvent } from '@/lib/checkout/processedEvents';
import { fulfillPendingCheckout } from '@/lib/checkout/fulfillPendingCheckout';
import { logActivity } from '@/lib/admin/activityLog';

export type ConfirmResult = 'fulfilled' | 'already_fulfilled' | 'no_checkout_record' | 'amount_mismatch';

function fulfillKey(merchantRefNum: string): string {
  return `paysafe:fulfill:${merchantRefNum}`;
}

export async function isPaysafeCheckoutFulfilled(merchantRefNum: string): Promise<boolean> {
  return hasProcessedEvent(fulfillKey(merchantRefNum));
}

/**
 * The single place a Paysafe payment turns into an order. Called by both the
 * browser-initiated payment route and the webhook, only AFTER Paysafe has
 * confirmed payment server-to-server (or via a signature-verified webhook).
 *
 * The atomic claim on `paysafe:fulfill:<merchantRefNum>` guarantees exactly
 * one fulfillment even when both paths confirm the same payment at once.
 */
export async function confirmPaysafePayment(
  merchantRefNum: string,
  paymentId: string,
  verifiedAmountMinor: number | undefined,
  source: 'payment-call' | 'webhook'
): Promise<ConfirmResult> {
  const pending = await getPendingCheckout(merchantRefNum);
  if (!pending) {
    if (await isPaysafeCheckoutFulfilled(merchantRefNum)) return 'already_fulfilled';
    // Money moved but we hold no cart for it (expired, or created elsewhere).
    // Never invent an order — surface it for a human.
    console.error(`[paysafe] PAID WITHOUT CHECKOUT RECORD: merchantRefNum=${merchantRefNum} paymentId=${paymentId} via ${source}`);
    await logActivity({
      actor: `paysafe-${source}`,
      action: 'payment-without-order',
      target: `paysafe ${paymentId}`,
      detail: `Paysafe confirmed payment for ${merchantRefNum} but no checkout record exists — review in the Paysafe portal and refund or create the order manually.`,
    });
    return 'no_checkout_record';
  }

  const expectedMinor = Math.round(pending.subtotal * 100);
  if (verifiedAmountMinor !== undefined && verifiedAmountMinor !== expectedMinor) {
    console.error(`[paysafe] Amount mismatch for ${merchantRefNum}: paid ${verifiedAmountMinor}, expected ${expectedMinor}. Not fulfilling.`);
    await logActivity({
      actor: `paysafe-${source}`,
      action: 'payment-amount-mismatch',
      target: `paysafe ${paymentId}`,
      detail: `Paid ${verifiedAmountMinor} cents, cart total ${expectedMinor} cents — not fulfilled; review in the Paysafe portal.`,
    });
    return 'amount_mismatch';
  }

  if (!(await claimEvent(fulfillKey(merchantRefNum)))) return 'already_fulfilled';

  try {
    await fulfillPendingCheckout(pending, paymentId);
  } catch (error) {
    // Let a webhook retry (or a repeat of the payment call) try again.
    await releaseEvent(fulfillKey(merchantRefNum));
    throw error;
  }
  await deletePendingCheckout(merchantRefNum);
  return 'fulfilled';
}
