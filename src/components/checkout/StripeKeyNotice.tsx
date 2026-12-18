import { classifyStripeSecret, STRIPE_LIVE_BLOCKED_MESSAGE, STRIPE_PREVIEW_MESSAGE } from '@/lib/stripe/mode';

/** Server-rendered so a missing or live key is visible before anyone submits a payment. */
export default function StripeKeyNotice() {
  const kind = classifyStripeSecret(process.env.STRIPE_SECRET_KEY);
  if (kind === 'test') return null;

  const message = kind === 'missing' ? STRIPE_PREVIEW_MESSAGE : STRIPE_LIVE_BLOCKED_MESSAGE;
  return (
    <p role="status" className="mb-6 rounded-lg border border-accent-primary/30 bg-accent-primary/10 px-4 py-3 text-body-sm font-body text-neutral-white">
      {message}
    </p>
  );
}
