import type { Metadata } from 'next';
import Link from 'next/link';
import { accessibility, cn, spacing } from '@/design';
import { paymentInstructionsNote } from '@/lib/purchases/plans';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Plan Request Received — Premium TechNoir',
  robots: { index: false },
};

export default function PlanRequestThanksPage() {
  const note = paymentInstructionsNote();

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-2xl')}>
      <h1 className="text-h2 font-heading font-bold text-neutral-white">Thanks!</h1>
      <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
        Thanks! We&apos;ll send you a payment request (PayPal invoice or Zelle) within 1 business day. Your plan starts once payment is received.
      </p>
      {note && <p className="mt-4 text-body-md font-body text-neutral-light-gray">{note}</p>}
      <p className="mt-8">
        <Link href="/" className={cn(accessibility.focusRing, 'text-accent-primary hover:underline')}>
          Return home
        </Link>
      </p>
    </section>
  );
}
