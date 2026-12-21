/** Shown wherever Checkout cannot start because no secret key is configured. */
export const STRIPE_PREVIEW_MESSAGE = 'Test/Preview Mode — Stripe key not yet connected';

/** Shown when a live secret is present but live checkout has not been enabled. */
export const STRIPE_LIVE_BLOCKED_MESSAGE =
  'Live charges are turned off on this preview. Connect a Stripe test key (sk_test_…) to try Checkout. No live payment will be created.';

/**
 * Non-secret Worker var. Live Stripe keys (sk_live_… / rk_live_…) are accepted
 * only when this is exactly "1". Any other value, or absent, keeps the
 * preview behaviour: live keys are refused.
 */
export const STRIPE_LIVE_CHECKOUT_FLAG = 'STRIPE_LIVE_CHECKOUT_ENABLED';

export type StripeSecretKind = 'missing' | 'test' | 'live';

/**
 * Classifies a Stripe secret without logging it.
 * Anything that is not an explicit test key is treated as live so a typo or a
 * restricted live key cannot start a charge unless live checkout is enabled.
 */
export function classifyStripeSecret(secret: string | undefined | null): StripeSecretKind {
  const key = secret?.trim() ?? '';
  if (!key) return 'missing';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  return 'live';
}

/** True only when the operator has explicitly enabled live Stripe Checkout. */
export function isLiveStripeCheckoutEnabled(flag: string | undefined | null = process.env.STRIPE_LIVE_CHECKOUT_ENABLED): boolean {
  return flag?.trim() === '1';
}

export type StripeCheckoutGate = 'ok' | 'missing' | 'live_blocked';

/**
 * Decides whether Checkout may call Stripe with the configured secret.
 * Fails closed: no key -> 'missing'; a live (or unrecognised) key without the
 * live flag -> 'live_blocked'.
 */
export function stripeCheckoutGate(
  secret: string | undefined | null = process.env.STRIPE_SECRET_KEY,
  liveFlag: string | undefined | null = process.env.STRIPE_LIVE_CHECKOUT_ENABLED
): StripeCheckoutGate {
  const kind = classifyStripeSecret(secret);
  if (kind === 'missing') return 'missing';
  if (kind === 'live' && !isLiveStripeCheckoutEnabled(liveFlag)) return 'live_blocked';
  return 'ok';
}
