/** Shown wherever Checkout cannot start because no secret key is configured. */
export const STRIPE_PREVIEW_MESSAGE = 'Test/Preview Mode — Stripe key not yet connected';

/** Shown when a live secret is present. This preview must not create a live charge. */
export const STRIPE_LIVE_BLOCKED_MESSAGE =
  'Live charges are turned off on this preview. Connect a Stripe test key (sk_test_…) to try Checkout. No live payment will be created.';

export type StripeSecretKind = 'missing' | 'test' | 'live';

/**
 * Classifies a Stripe secret without logging it.
 * Anything that is not an explicit test key is treated as live so a typo or a
 * restricted live key cannot start a charge from this preview.
 */
export function classifyStripeSecret(secret: string | undefined | null): StripeSecretKind {
  const key = secret?.trim() ?? '';
  if (!key) return 'missing';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  return 'live';
}
