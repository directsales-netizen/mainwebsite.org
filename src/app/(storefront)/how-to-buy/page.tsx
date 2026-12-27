import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANY_EMAIL, COMPANY_OWNER, COMPANY_PHONE_DISPLAY, COMPANY_PHONE_TEL } from '@/lib/procurement/company';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'How to Buy — Premium TechNoir',
  description:
    'How government and institutional buyers request a quote, issue a purchase order, pay by government purchase card under $15,000, and how Miami-Dade and federal payment timing works.',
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
          Quotes and purchase orders are the standard path. A buyer account is optional and free: email and password, with no paid platform.
        </p>

        <GlassCard className="mt-10 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">1. Quotes and purchase orders</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-body-md font-body text-neutral-light-gray">
            <li>Send item specifications, quantities, delivery address, and needed-by date, or reference a solicitation number.</li>
            <li>Premium TechNoir replies with a written quote.</li>
            <li>The buyer issues a purchase order.</li>
            <li>Delivery goes directly to the buyer’s designated address.</li>
          </ol>
          <Link href="/quote" className={cn(buttonVariants.primary, 'mt-6 inline-flex px-5 py-3 text-body-sm')}>
            Request a Quote
          </Link>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">2. Government Visa and purchase cards</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            The federal micro-purchase threshold, and the typical purchase-card limit used for these orders, is <strong className="text-neutral-white">$15,000</strong>. Construction and some service thresholds are lower.
          </p>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">
            After a quote is approved, card payment for an eligible government purchase under $15,000 uses the existing Stripe payment page. The buyer enters the approved quote reference; the amount is the quote on file.
          </p>
          <Link href="/pay" className={cn(buttonVariants.secondary, 'mt-6 inline-flex px-5 py-3 text-body-sm')}>
            Pay an approved quote
          </Link>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">3. Direct deposit and checks</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            Federal electronic funds transfer depends on an active SAM.gov registration and the EFT information on that registration. SAM is not shown as active on this site, so federal direct deposit is not offered as a current payment method.
          </p>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">
            Miami-Dade County starts new suppliers on <strong className="text-neutral-white">paper checks</strong>. Direct deposit is a separate enrollment and is not automatic when a vendor record is created.
          </p>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">4. Payment timing</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-body-md font-body text-neutral-light-gray">
            <li>Federal payment is due the later of 30 days after a proper invoice or 30 days after acceptance, under the Prompt Payment rules that apply to the order.</li>
            <li>Florida local governments generally have 45 days for goods or services other than construction.</li>
            <li>Miami-Dade County payment timing follows the County’s prompt-payment terms on the purchase. County invoices should reference the delivery ticket or packing slip signed by a County representative.</li>
          </ul>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            Custom net terms are not offered. Any prompt-payment discount would be stated on the written quote, not required here.
          </p>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Purchasing contact</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">{COMPANY_OWNER}</p>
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
