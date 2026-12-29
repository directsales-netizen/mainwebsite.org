import type { Metadata } from 'next';
import Link from 'next/link';
import {
  COMPANY_CITY,
  COMPANY_EMAIL,
  COMPANY_LEGAL_NAME,
  COMPANY_DOCUMENTS,
  COMPANY_ENTITY,
  COMPANY_PHONE_DISPLAY,
  COMPANY_PHONE_TEL,
  NAICS_PROPOSED,
  PAST_PERFORMANCE_STATEMENT,
} from '@/lib/procurement/company';
import { CATALOG_CATEGORIES } from '@/lib/procurement/catalog';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'Capabilities — Premium TechNoir',
  description:
    'Premium TechNoir LLC commercial and institutional procurement capabilities: laboratory and diagnostic supplies, safety and deployment equipment, industrial and facility supplies, agency programs, and commercial equipment sourcing.',
  alternates: { canonical: '/capabilities' },
};

export default function CapabilitiesPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Capabilities', url: absoluteUrl('/capabilities') },
        ])}
      />
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Capabilities</p>
        <h1 className="mt-3 max-w-3xl text-h1 font-heading font-bold text-neutral-white">Commercial &amp; institutional procurement capabilities</h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          {COMPANY_LEGAL_NAME} is based in {COMPANY_CITY}. We quote and fulfill multi-category supply requests for agencies, institutions, and commercial buyers, then deliver to the designated address.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 tablet:grid-cols-2">
          {CATALOG_CATEGORIES.map((category) => (
            <GlassCard key={category.id} className="p-6">
              <h2 className="text-h5 font-heading font-semibold text-neutral-white">{category.title}</h2>
              <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{category.summary}</p>
            </GlassCard>
          ))}
        </div>

        <GlassCard className="mt-10 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Company data</h2>
          <dl className="mt-4 grid gap-3 text-body-md font-body text-neutral-light-gray tablet:grid-cols-2">
            <div>
              <dt className="text-neutral-silver">Legal name</dt>
              <dd className="text-neutral-white">{COMPANY_LEGAL_NAME}</dd>
            </div>
            <div>
              <dt className="text-neutral-silver">Entity</dt>
              <dd className="text-neutral-white">{COMPANY_ENTITY}</dd>
            </div>
            <div>
              <dt className="text-neutral-silver">Location</dt>
              <dd className="text-neutral-white">{COMPANY_CITY}</dd>
            </div>
            <div>
              <dt className="text-neutral-silver">Documents</dt>
              <dd className="text-neutral-white">{COMPANY_DOCUMENTS}</dd>
            </div>
            <div>
              <dt className="text-neutral-silver">How to buy</dt>
              <dd>Written quote, then purchase order or approved payment.</dd>
            </div>
            <div>
              <dt className="text-neutral-silver">Public agencies</dt>
              <dd>Public agencies can request quotes too. Registration identifiers are not shown as active.</dd>
            </div>
          </dl>
        </GlassCard>

        <GlassCard className="mt-6 overflow-x-auto p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Supply classifications</h2>
          <p className="mt-3 text-body-sm font-body text-neutral-light-gray">
            These NAICS codes describe the supply lines. They are not presented as an active registration listing.
          </p>
          <table className="mt-6 w-full min-w-[36rem] text-left text-body-sm font-body">
            <caption className="sr-only">Proposed NAICS codes</caption>
            <thead>
              <tr className="border-b border-neutral-titanium/20 text-neutral-silver">
                <th className="py-2 pr-4 font-semibold">NAICS</th>
                <th className="py-2 pr-4 font-semibold">Title</th>
                <th className="py-2 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody>
              {NAICS_PROPOSED.map((row) => (
                <tr key={row.code} className="border-b border-neutral-titanium/10 text-neutral-light-gray">
                  <td className="py-3 pr-4 text-neutral-white">{row.code}</td>
                  <td className="py-3 pr-4">{row.title}</td>
                  <td className="py-3">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Past performance</h2>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">{PAST_PERFORMANCE_STATEMENT}</p>
        </GlassCard>

        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Point of contact</h2>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">{COMPANY_LEGAL_NAME}</p>
          <p className="mt-2">
            <a href={`mailto:${COMPANY_EMAIL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
              {COMPANY_EMAIL}
            </a>
          </p>
          <p className="mt-2">
            <a href={`tel:${COMPANY_PHONE_TEL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
              {COMPANY_PHONE_DISPLAY}
            </a>
          </p>
          <Link href="/quote" className={cn(buttonVariants.primary, 'mt-6 inline-flex px-5 py-3 text-body-sm')}>
            Request a Quote
          </Link>
        </GlassCard>
      </section>
    </>
  );
}
