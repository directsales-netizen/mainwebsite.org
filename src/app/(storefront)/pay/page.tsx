import type { Metadata } from 'next';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';
import { accessibility, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';
import StripeKeyNotice from '@/components/checkout/StripeKeyNotice';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import PayQuoteForm from './PayQuoteForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pay an Approved Quote — Premium TechNoir',
  description:
    'Pay a custom, government, or business invoice that Premium TechNoir has already approved. Listed shop prices are not used.',
  alternates: { canonical: '/pay' },
  openGraph: { title: 'Pay an Approved Quote — Premium TechNoir', url: '/pay', type: 'website' },
};

export default function PayQuotePage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Pay a quote', url: absoluteUrl('/pay') },
        ])}
      />
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
        <p className="text-label-sm font-body font-semibold uppercase text-accent-primary">Business & government</p>
        <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">Pay an approved quote</h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          Use this page when Premium TechNoir has already approved a quote. Government purchase-card payments under $15,000 use this same Stripe path after approval.
          You do not enter an amount. The total on the secure payment page is the quote we issued, and it does not change any price in the shop.
        </p>

        <GlassCard className="mt-8 p-6 tablet:p-10">
          <StripeKeyNotice />
          <ol className="mt-6 list-decimal space-y-2 pl-5 text-body-sm font-body text-neutral-light-gray">
            <li>Enter the quote reference from your approval email, such as PTN- followed by eight characters.</li>
            <li>Enter the billing email exactly as it appears on that quote.</li>
            <li>Continue to Stripe. You can pay by card or any method Stripe shows for this invoice.</li>
            <li>A receipt is emailed when the payment succeeds. Nothing is charged if you leave the payment page.</li>
          </ol>
          <PayQuoteForm />
        </GlassCard>

        <p className="mt-8 text-body-sm font-body text-neutral-silver">
          Buying a listed device instead?{' '}
          <Link href="/shop" className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary')}>
            Shop the catalog
          </Link>
          . Need a quote first?{' '}
          <Link href="/quote" className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary')}>
            Request a quote
          </Link>
        </p>
      </section>
    </>
  );
}
