import type { Metadata } from 'next';
import Link from 'next/link';
import { CATALOG_CATEGORIES, itemsForCategory } from '@/lib/procurement/catalog';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'Procurement Catalog — Premium TechNoir',
  description:
    'Request a quote for drug screening supplies, partner-lab screening coordination, lab and cleanroom supplies, teaching specimens, and general supplies for businesses, labs, clinics, and institutions. No public prices.',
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
        <h1 className="mt-3 max-w-3xl text-h1 font-heading font-bold text-neutral-white">Items quoted to your specification</h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          Every item is request-a-quote. Public prices are not listed. Premium TechNoir does not claim authorized-reseller or distributor status for any brand.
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

      {CATALOG_CATEGORIES.map((category) => (
        <section
          key={category.id}
          id={category.slug}
          className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] scroll-mt-28 pb-16')}
        >
          <Fade variant="up">
            <h2 className="text-h2 font-heading font-bold text-neutral-white">{category.title}</h2>
            <p className="mt-3 max-w-2xl text-body-md font-body text-neutral-light-gray">{category.summary}</p>
          </Fade>
          <div className="mt-8 grid grid-cols-1 gap-6 desktop:grid-cols-2">
            {itemsForCategory(category.id).map((item) => (
              <GlassCard key={item.id} className="flex h-full flex-col p-6">
                <h3 className="text-h5 font-heading font-semibold text-neutral-white">{item.name}</h3>
                <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{item.summary}</p>
                <ul className="mt-4 list-disc space-y-1 pl-5 text-body-sm font-body text-neutral-silver">
                  {item.specs.map((spec) => (
                    <li key={spec}>{spec}</li>
                  ))}
                </ul>
                <p className="mt-4 text-body-sm font-body text-neutral-silver">Unit: {item.unit}</p>
                <p className="mt-1 text-body-sm font-body text-neutral-silver">{item.delivery}</p>
                <p className="mt-4 text-body-sm font-body font-semibold text-accent-primary">Request a quote — no public price</p>
                <Link
                  href={`/quote?item=${encodeURIComponent(item.id)}`}
                  className={cn(buttonVariants.primary, 'mt-5 inline-flex w-fit px-5 py-3 text-body-sm')}
                >
                  Request a quote
                </Link>
              </GlassCard>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
