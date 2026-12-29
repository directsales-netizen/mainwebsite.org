import type { Metadata } from 'next';
import Link from 'next/link';
import ProcurementHero from '@/components/sections/ProcurementHero';
import Fade from '@/components/animations/Fade';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import { COMPANY_CREDENTIALS, COMPANY_LEGAL_NAME } from '@/lib/procurement/company';
import { absoluteUrl } from '@/lib/site';
import { buttonVariants, cn, spacing } from '@/design';

export const metadata: Metadata = {
  title: 'Government & Commercial Procurement — Premium TechNoir',
  description:
    'Premium TechNoir LLC is a multi-category government and commercial procurement and supply partner in Hialeah, Florida. Request a written quote for laboratory, safety, industrial, agency, and commercial supply programs.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <div className="relative isolate overflow-hidden">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
        ])}
      />
      <ProcurementHero />

      <section aria-label="Certifications and credentials" className="border-y border-neutral-titanium/15 bg-bg-secondary/70">
        <div className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] py-6')}>
          <p className="text-center text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">
            Certifications &amp; credentials
          </p>
          <p className="mt-2 text-center text-body-sm font-body text-neutral-silver">{COMPANY_LEGAL_NAME}</p>
          <ul className="mt-5 grid grid-cols-1 gap-3 tablet:grid-cols-2 desktop:grid-cols-3">
            {COMPANY_CREDENTIALS.map((credential) => (
              <li
                key={credential}
                className="rounded-lg border border-accent-primary/15 bg-bg-primary/40 px-4 py-3 text-center text-body-sm font-body text-neutral-white"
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
            Laboratory and diagnostic supplies, safety and deployment equipment, industrial and facility supplies, agency programs, and commercial equipment. Send a specification or supply list and we reply with a written quote.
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
    </div>
  );
}
