import type { Metadata } from 'next';
import Link from 'next/link';
import { CATALOG_CATEGORIES } from '@/lib/procurement/catalog';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'Procurement Catalog — Premium TechNoir',
  description:
    'Request a quote for laboratory and clinical consumables, cleanroom supplies, diagnostic and screening supplies, operations supplies, and custom multi-item sourcing. No public prices.',
  alternates: { canonical: '/catalog' },
};

export default function CatalogPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Catalog', url: absoluteUrl('/catalog') },
        ])}
      />
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Procurement catalog</p>
        <h1 className="mt-3 max-w-3xl text-h1 font-heading font-bold text-neutral-white">Supply categories quoted to your specification</h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          Every category is request-a-quote. Public prices are not listed. Send a specification or supply list and we reply with a written quote.
        </p>
        <nav aria-label="Catalog categories" className="mt-8 flex flex-wrap gap-3">
          {CATALOG_CATEGORIES.map((category) => (
            <a
              key={category.id}
              href={`#${category.slug}`}
              className={cn(accessibility.focusRing, 'rounded-full border border-neutral-titanium/20 px-4 py-2 text-body-sm font-body text-neutral-light-gray hover:border-accent-primary/40 hover:text-accent-primary')}
            >
              {category.title}
            </a>
          ))}
        </nav>
      </section>

      <section className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] pb-16')}>
        <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
          {CATALOG_CATEGORIES.map((category) => (
            <GlassCard key={category.id} id={category.slug} className="flex h-full scroll-mt-28 flex-col p-6">
              <Fade variant="up">
                <h2 className="text-h4 font-heading font-bold text-neutral-white">{category.title}</h2>
                <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{category.summary}</p>
                <p className="mt-4 text-body-sm font-body font-semibold text-accent-primary">Request a quote — no public price</p>
                <Link
                  href={`/quote?item=${encodeURIComponent(category.id)}`}
                  className={cn(buttonVariants.primary, 'mt-5 inline-flex w-fit px-5 py-3 text-body-sm')}
                >
                  Request a quote
                </Link>
              </Fade>
            </GlassCard>
          ))}
        </div>
      </section>
    </>
  );
}
