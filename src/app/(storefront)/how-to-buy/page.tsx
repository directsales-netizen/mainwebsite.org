import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANY_EMAIL, COMPANY_LEGAL_NAME, COMPANY_PHONE_DISPLAY, COMPANY_PHONE_TEL } from '@/lib/procurement/company';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'How to Buy — Premium TechNoir',
  description:
    'How businesses, labs, clinics, and institutions request a quote, issue a purchase order, pay by purchase card, and use invoice or net terms after a written quote.',
  alternates: { canonical: '/how-to-buy' },
};

export default function HowToBuyPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'How to Buy', url: absoluteUrl('/how-to-buy') },
        ])}
      />
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
        <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Purchasing</p>
        <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">How to buy</h1>
        <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
          Quotes and purchase orders are the standard path for businesses, institutions, and public agencies. A buyer account is optional and free: email and password, with no paid platform.
        </p>

        <GlassCard className="mt-10 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">1. Quotes and purchase orders</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-body-md font-body text-neutral-light-gray">
            <li>Send item specifications, a supply list, quantities, delivery address, needed-by date, and order frequency if the request is recurring.</li>
            <li>Premium TechNoir replies with a written quote.</li>
            <li>The buyer issues a purchase order.</li>
            <li>Delivery goes directly to the buyer’s designated address.</li>
          </ol>
          <Link href="/quote" className={cn(buttonVariants.primary, 'mt-6 inline-flex px-5 py-3 text-body-sm')}>
            Request a Quote
          </Link>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">2. Purchase cards</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            After a quote is approved, card payment can use the existing Stripe payment page. The buyer enters the approved quote reference; the amount is the quote on file. Purchase-card orders are accepted up to <strong className="text-neutral-white">$15,000</strong>.
          </p>
          <Link href="/pay" className={cn(buttonVariants.secondary, 'mt-6 inline-flex px-5 py-3 text-body-sm')}>
            Pay an approved quote
          </Link>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">3. Invoices, checks, and direct deposit</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            Most orders are paid against the written quote and invoice. Direct deposit is available only after a separate enrollment; it is not automatic when a buyer account is created.
          </p>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">
            Public agencies can buy through the same quote and purchase-order path. Miami-Dade County starts new suppliers on paper checks, and direct deposit is a separate enrollment.
          </p>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">4. Net terms and payment timing</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            Net 30 is available for approved accounts. Payment timing is stated on the written quote and invoice. Standard commercial invoices follow the terms agreed for that order.
          </p>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">
            Public agencies follow the payment timing that applies to their purchase. Any prompt-payment discount would be stated on the written quote.
          </p>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Purchasing contact</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">{COMPANY_LEGAL_NAME}</p>
          <p className="mt-2 text-body-md font-body">
            <a href={`mailto:${COMPANY_EMAIL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
              {COMPANY_EMAIL}
            </a>
          </p>
          <p className="mt-2 text-body-md font-body">
            <a href={`tel:${COMPANY_PHONE_TEL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
              {COMPANY_PHONE_DISPLAY}
            </a>
          </p>
        </GlassCard>
      </section>
    </>
  );
}
