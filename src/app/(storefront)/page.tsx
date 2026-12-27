import type { Metadata } from 'next';
import Link from 'next/link';
import ProcurementHero from '@/components/sections/ProcurementHero';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import { CATALOG_CATEGORIES } from '@/lib/procurement/catalog';
import { COMPANY_CITY, COMPANY_LEGAL_NAME, PAST_PERFORMANCE_STATEMENT } from '@/lib/procurement/company';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';

export const metadata: Metadata = {
  title: 'Procurement & Supply Chain — Premium TechNoir',
  description:
    'Premium TechNoir LLC in Hialeah, Florida provides procurement and supply chain services for businesses, labs, clinics, and institutions. Request a quote for drug-screening supplies, lab and cleanroom supplies, teaching specimens, and general supplies.',
  alternates: { canonical: '/' },
};

const STEPS = [
  { title: 'Send specs or a request', body: 'Share item details, quantities, delivery address, and needed-by date.' },
  { title: 'Receive a written quote', body: 'We reply with a written quote. Procurement catalog items are priced per request, not listed with public prices.' },
  { title: 'Issue a purchase order', body: 'After you accept the quote, issue a purchase order. Delivery goes to your designated address.' },
];

export default function HomePage() {
  return (
    <div className="relative isolate overflow-hidden">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
        ])}
      />
      <ProcurementHero />

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <Fade variant="up">
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.24em] text-accent-primary">Supply lines</p>
          <h2 className="mt-3 text-h2 font-heading font-bold text-neutral-white">What we quote</h2>
        </Fade>
        <div className="mt-10 grid grid-cols-1 gap-6 tablet:grid-cols-2 desktop:grid-cols-3">
          {CATALOG_CATEGORIES.map((category, index) => (
            <Fade key={category.id} variant="up" transition={{ delay: index * 0.06 }}>
              <GlassCard className="flex h-full flex-col p-6">
                <h3 className="text-h5 font-heading font-semibold text-neutral-white">{category.title}</h3>
                <p className="mt-3 flex-1 text-body-sm font-body text-neutral-light-gray">{category.summary}</p>
                <Link href={`/catalog#${category.slug}`} className={cn(accessibility.focusRing, 'mt-5 inline-flex min-h-6 items-center rounded-sm text-body-sm font-semibold text-accent-primary')}>
                  View catalog
                </Link>
              </GlassCard>
            </Fade>
          ))}
        </div>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <GlassCard className="p-6 tablet:p-10">
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Company</p>
          <h2 className="mt-3 text-h3 font-heading font-bold text-neutral-white">{COMPANY_LEGAL_NAME}</h2>
          <p className="mt-3 max-w-3xl text-body-md font-body text-neutral-light-gray">
            Based in {COMPANY_CITY}. We quote supply for businesses, labs, clinics, and institutions, then deliver to the buyer’s designated address.
          </p>
          <p className="mt-4 max-w-3xl text-body-md font-body text-neutral-light-gray">{PAST_PERFORMANCE_STATEMENT}</p>
        </GlassCard>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <h2 className="text-h2 font-heading font-bold text-neutral-white">How to buy</h2>
        <ol className="mt-10 grid grid-cols-1 gap-6 tablet:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <GlassCard className="h-full p-6">
                <p className="text-label-sm font-body font-semibold uppercase tracking-[0.16em] text-accent-primary">Step {index + 1}</p>
                <h3 className="mt-3 text-h5 font-heading font-semibold text-neutral-white">{step.title}</h3>
                <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{step.body}</p>
              </GlassCard>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-col gap-4 tablet:flex-row">
          <Link href="/how-to-buy" className={cn(buttonVariants.secondary, 'inline-flex items-center justify-center px-6 py-3 text-body-md')}>
            Payment and purchase details
          </Link>
          <Link href="/quote" className={cn(buttonVariants.primary, 'inline-flex items-center justify-center px-6 py-3 text-body-md')}>
            Request a Quote
          </Link>
        </div>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <GlassCard className="p-6 tablet:p-10">
          <h2 className="text-h3 font-heading font-bold text-neutral-white">Refurbished technology</h2>
          <p className="mt-3 max-w-2xl text-body-md font-body text-neutral-light-gray">
            The technology store remains available as a secondary line, with graded devices, cart, and checkout.
          </p>
          <Link href="/technology" className={cn(buttonVariants.ghost, 'mt-6 inline-flex px-6 py-3 text-body-md')}>
            Visit the technology store
          </Link>
        </GlassCard>
      </section>
    </div>
  );
}
