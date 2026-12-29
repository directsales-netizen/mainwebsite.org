import type { Metadata } from 'next';
import Link from 'next/link';
import ProcurementHero from '@/components/sections/ProcurementHero';
import Fade from '@/components/animations/Fade';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import {
  COMPANY_CITY,
  COMPANY_CREDENTIALS,
  COMPANY_DOCUMENTS,
  COMPANY_EMAIL,
  COMPANY_LEGAL_NAME,
  COMPANY_PHONE_DISPLAY,
  COMPANY_PHONE_TEL,
} from '@/lib/procurement/company';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';

export const metadata: Metadata = {
  title: 'Commercial & Institutional Procurement — Premium TechNoir',
  description:
    'Premium TechNoir LLC is a commercial and institutional procurement and supply partner in Hialeah, Florida. Request a written quote for laboratory, clinical, cleanroom, diagnostic, and operations supply programs.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <div className="relative isolate overflow-x-hidden">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
        ])}
      />
      <ProcurementHero />

      <section
        aria-label="Buying terms"
        className="relative -mt-16 bg-gradient-to-b from-transparent via-bg-primary/25 to-transparent pt-10"
      >
        <p className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] py-5 text-center text-body-sm font-body leading-7 tracking-[0.04em] text-neutral-silver tablet:text-body-md')}>
          Purchase Orders · Net 30 (Approved Accounts) · Purchase Cards up to $15K · 1-Business-Day Written Quotes
        </p>
      </section>

      <section
        aria-label="Certifications and credentials"
        className="relative bg-gradient-to-b from-transparent via-bg-secondary/45 to-transparent"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 h-24 bg-gradient-to-b from-transparent via-bg-primary/20 to-transparent"
        />
        <div className={cn(spacing.containerPadding, 'relative mx-auto max-w-[1440px] py-10')}>
          <p className="text-center text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">
            Certifications &amp; credentials
          </p>
          <p className="mt-2 text-center text-body-sm font-body text-neutral-silver">{COMPANY_LEGAL_NAME}</p>
          <ul className="mt-5 grid grid-cols-1 gap-3 tablet:grid-cols-2 desktop:grid-cols-3">
            {COMPANY_CREDENTIALS.map((credential) => (
              <li
                key={credential}
                className="glass-depth rounded-lg border border-white/10 bg-bg-primary/55 px-4 py-3 text-center text-body-sm font-body text-neutral-white"
              >
                {credential}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={cn(spacing.containerPadding, 'mx-auto max-w-3xl py-16 text-center tablet:py-20')}>
        <Fade variant="up">
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.24em] text-accent-primary">Procurement &amp; supply</p>
          <h2 className="mt-3 text-h2 font-heading font-bold text-neutral-white">Quoted to your specification</h2>
          <p className="mx-auto mt-4 max-w-2xl text-body-md font-body leading-7 text-neutral-light-gray">
            Laboratory and clinical consumables, cleanroom supplies, diagnostic and screening supplies, operations supplies, and custom multi-item sourcing. Send a specification or supply list and we reply with a written quote.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-4 tablet:flex-row">
            <Link href="/quote" className={cn(buttonVariants.primary, 'inline-flex items-center justify-center px-8 py-4 text-body-md')}>
              Request a Quote
            </Link>
            <Link href="/catalog" className={cn(buttonVariants.ghost, 'inline-flex items-center justify-center px-8 py-4 text-body-md')}>
              View catalog
            </Link>
          </div>
        </Fade>
      </section>

      <section
        aria-label="Company information"
        className="relative bg-gradient-to-b from-transparent via-bg-secondary/35 to-transparent"
      >
        <div className={cn(spacing.containerPadding, 'mx-auto max-w-3xl py-12 text-center tablet:py-16')}>
          <Fade variant="up">
            <p className="text-label-sm font-body font-semibold uppercase tracking-[0.24em] text-accent-primary">Company information</p>
            <div className="glass-depth mx-auto mt-5 max-w-xl rounded-xl border border-white/10 bg-bg-secondary/70 px-6 py-6 backdrop-blur-xl">
              <p className="text-body-md font-body font-semibold text-neutral-white">{COMPANY_LEGAL_NAME}</p>
              <p className="mt-2 text-body-sm font-body text-neutral-silver">{COMPANY_CITY}</p>
              <p className="mt-3 text-body-sm font-body">
                <a href={`mailto:${COMPANY_EMAIL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
                  {COMPANY_EMAIL}
                </a>
              </p>
              <p className="mt-2 text-body-sm font-body">
                <a href={`tel:${COMPANY_PHONE_TEL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
                  {COMPANY_PHONE_DISPLAY}
                </a>
              </p>
              <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{COMPANY_DOCUMENTS}</p>
            </div>
          </Fade>
        </div>
      </section>
    </div>
  );
}
