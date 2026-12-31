import type { Metadata } from 'next';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';
import { accessibility, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import { PLAN_OPTIONS, isPlanOption, planPriceUsd } from '@/lib/purchases/plans';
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
  searchParams: Promise<{ plan?: string; lang?: string }>;
}) {
  const params = await searchParams;
  const requested = params.plan?.trim() ?? '';
  const locale = params.lang === 'es' ? 'es' : 'en';
  const initialPlan = isPlanOption(requested) ? requested : PLAN_OPTIONS[0];
  const priceUsd = planPriceUsd(initialPlan);
  const isSpanish = locale === 'es';

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: isSpanish ? 'Inicio' : 'Home', url: absoluteUrl('/') },
          { name: isSpanish ? 'Solicitar un paquete' : 'Request a plan', url: absoluteUrl('/pay') },
        ])}
      />
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')} lang={locale}>
        <p className="text-label-sm font-body font-semibold uppercase text-accent-primary">
          {isSpanish ? 'Compras' : 'Purchasing'}
        </p>
        <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">
          {isSpanish ? 'Solicitar este paquete' : 'Request this plan'}
        </h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          {isSpanish
            ? 'Indíquenos quién es usted, qué paquete desea y el monto. Enviaremos una factura formal de PayPal de Premium TechNoir LLC para esa solicitud. En esta página no se cobra nada.'
            : 'Tell us who you are, which package you want, and the amount from the written quote. We will send a formal PayPal invoice for that request. Nothing is charged on this page.'}
        </p>
        {priceUsd !== null && (
          <p className="mt-3 text-body-md font-body text-neutral-white">
            {initialPlan} — ${priceUsd} USD
          </p>
        )}

        <GlassCard className="mt-8 p-6 tablet:p-10">
          <RequestPlanForm initialPlan={initialPlan} locale={locale} />
        </GlassCard>

        <p className="mt-8 text-body-sm font-body text-neutral-silver">
          {isSpanish ? '¿Necesita una cotización primero?' : 'Need a quote first?'}{' '}
          <Link href="/quote" className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary')}>
            {isSpanish ? 'Solicitar una cotización' : 'Request a quote'}
          </Link>
        </p>
      </section>
    </>
  );
}
