/** Shown to customers wherever card payment cannot start. */
export const STRIPE_UNAVAILABLE_MESSAGE = "Online card payment isn't available yet. Please contact us to complete your order. Nothing was charged.";

export type StripeSecretKind = 'missing' | 'test' | 'live';

/**
 * Classifies a Stripe secret without logging it.
 * Anything that is not an explicit test key is treated as live so a typo or a
 * restricted live key cannot start a charge by accident.
 */
export function classifyStripeSecret(secret: string | undefined | null): StripeSecretKind {
  const key = secret?.trim() ?? '';
  if (!key) return 'missing';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  return 'live';
}

/**
 * Hosted Checkout and quote payment accept test keys right away. Real charges
 * also need STRIPE_LIVE_CHECKOUT=on, so a live key alone never starts them.
 */
export function isHostedCheckoutAllowed(secret: string | undefined | null, liveCheckout: string | undefined | null): boolean {
  const kind = classifyStripeSecret(secret);
  return kind === 'test' || (kind === 'live' && liveCheckout === 'on');
}
