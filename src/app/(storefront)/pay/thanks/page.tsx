import type { Metadata } from 'next';
import Link from 'next/link';
import { accessibility, cn, spacing } from '@/design';
import { formatUsdFromCents } from '@/lib/money';
import { PAYMENT_INSTRUCTION, paymentInstructionsNote } from '@/lib/purchases/plans';
import { getManualPurchase } from '@/lib/purchases/store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Plan Request Received — Premium TechNoir',
  robots: { index: false },
};

export default async function PlanRequestThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const reference = (await searchParams).ref?.trim() ?? '';
  const purchase = /^PTN-\d{4}-\d{4,}$/.test(reference) ? await getManualPurchase(reference) : null;
  const note = paymentInstructionsNote();

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-2xl')}>
      <h1 className="text-h2 font-heading font-bold text-neutral-white">Thanks!</h1>
      {purchase ? (
        <dl className="mt-6 grid gap-3 text-body-md font-body text-neutral-light-gray">
          <div>
            <dt className="text-label-sm font-semibold uppercase text-neutral-silver">Reference number</dt>
            <dd className="mt-1 text-neutral-white">{purchase.id}</dd>
          </div>
          <div>
            <dt className="text-label-sm font-semibold uppercase text-neutral-silver">Package</dt>
            <dd className="mt-1 text-neutral-white">{purchase.plan}</dd>
          </div>
          <div>
            <dt className="text-label-sm font-semibold uppercase text-neutral-silver">Amount</dt>
            <dd className="mt-1 text-neutral-white">
              {typeof purchase.amountCents === 'number' ? formatUsdFromCents(purchase.amountCents) : 'Amount not recorded'}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-4 text-body-md font-body text-neutral-light-gray">
          Your request was received. Keep the reference number from this confirmation for payment.
        </p>
      )}
      <p className="mt-6 text-body-lg font-body text-neutral-light-gray">{PAYMENT_INSTRUCTION}</p>
      {note && <p className="mt-4 text-body-md font-body text-neutral-light-gray">{note}</p>}
      <p className="mt-8">
        <Link href="/" className={cn(accessibility.focusRing, 'text-accent-primary hover:underline')}>
          Return home
        </Link>
      </p>
    </section>
  );
}
