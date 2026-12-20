import { isHostedCheckoutAllowed, STRIPE_UNAVAILABLE_MESSAGE } from '@/lib/stripe/mode';

/** Server-rendered, so customers see that card payment is off before filling anything in. */
export default function StripeKeyNotice() {
  if (isHostedCheckoutAllowed(process.env.STRIPE_SECRET_KEY, process.env.STRIPE_LIVE_CHECKOUT)) return null;
  return (
    <p role="status" className="mb-6 rounded-lg border border-accent-primary/30 bg-accent-primary/10 px-4 py-3 text-body-sm font-body text-neutral-white">
      {STRIPE_UNAVAILABLE_MESSAGE}
    </p>
  );
}
