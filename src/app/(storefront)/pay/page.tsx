import type { Metadata } from 'next';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';
import { accessibility, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import { PLAN_OPTIONS, isPlanOption } from '@/lib/purchases/plans';
import RequestPlanForm from './RequestPlanForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Request a Plan — Premium TechNoir',
  description: 'Request a purchasing plan. Payment is arranged manually by PayPal invoice or Zelle after review.',
  alternates: { canonical: '/pay' },
  openGraph: { title: 'Request a Plan — Premium TechNoir', url: '/pay', type: 'website' },
};

export default async function RequestPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const requested = (await searchParams).plan?.trim() ?? '';
  const initialPlan = isPlanOption(requested) ? requested : PLAN_OPTIONS[0];

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Request a plan', url: absoluteUrl('/pay') },
        ])}
      />
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
        <p className="text-label-sm font-body font-semibold uppercase text-accent-primary">Purchasing</p>
        <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">Request this plan</h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          Tell us who you are, which package you want, and the amount from the written quote. We will send a formal PayPal invoice for that request. Nothing is charged on this page.
        </p>

        <GlassCard className="mt-8 p-6 tablet:p-10">
          <RequestPlanForm initialPlan={initialPlan} />
        </GlassCard>

        <p className="mt-8 text-body-sm font-body text-neutral-silver">
          Need a quote first?{' '}
          <Link href="/quote" className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary')}>
            Request a quote
          </Link>
        </p>
      </section>
    </>
  );
}
