import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { getProducts } from '@/lib/api';
import { first, type RawSearchParams } from '@/lib/filters';
import { COLLECTIONS } from '@/lib/collections';
import { accessibility, buttonVariants, cn, inputVariants, spacing } from '@/design';
import ProductGrid from '@/components/shop/ProductGrid';
import Pagination from '@/components/shop/Pagination';

const MAX_QUERY_LENGTH = 100;

export async function generateMetadata({ searchParams }: { searchParams: Promise<RawSearchParams> }): Promise<Metadata> {
  const query = normalizeQuery(first((await searchParams).q));
  return {
    title: query ? `“${query}” — Search — Premium TechNoir` : 'Search Inventory — Premium TechNoir',
    description: 'Search Premium TechNoir’s inventory of professionally tested refurbished devices.',
    alternates: { canonical: '/search' },
    // Result pages are thin, query-specific duplicates of /shop — keep them out of the index.
    robots: query ? { index: false, follow: true } : undefined,
  };
}

function normalizeQuery(raw: string | undefined): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH);
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const raw = await searchParams;
  const query = normalizeQuery(first(raw.q));
  const pageParam = Number(first(raw.page));
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;

  const results = query ? await getProducts({ search: query, page, sort: 'popular' }) : null;

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
      <h1 className="text-h2 font-heading font-bold text-neutral-white">Search inventory</h1>

      <form role="search" action="/search" method="get" className="mt-6 flex max-w-2xl flex-col gap-3 tablet:flex-row">
        <label htmlFor="search-q" className="sr-only">Search devices</label>
        <div className="relative flex-1">
          <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-silver" />
          <input
            id="search-q"
            type="search"
            name="q"
            defaultValue={query}
            maxLength={MAX_QUERY_LENGTH}
            placeholder="Try “MacBook Pro”, “iPhone 13”, or “iMac”"
            autoComplete="off"
            className={cn(inputVariants.base, 'w-full pl-10')}
          />
        </div>
        <button type="submit" className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-md')}>
          Search
        </button>
      </form>

      {results ? (
        <div className="mt-8">
          <p role="status" aria-live="polite" className="text-body-sm font-body text-neutral-silver">
            {results.total === 0
              ? `No devices match “${query}”.`
              : `${results.total} ${results.total === 1 ? 'device matches' : 'devices match'} “${query}”.`}
          </p>
          {results.total === 0 ? (
            <SuggestedCollections heading="Browse a category instead" />
          ) : (
            <>
              <ProductGrid products={results.products} clearFiltersHref="/search" />
              <Pagination page={results.page} totalPages={results.totalPages} searchParams={{ q: query }} basePath="/search" />
            </>
          )}
        </div>
      ) : (
        <SuggestedCollections heading="Popular categories" />
      )}
    </section>
  );
}

function SuggestedCollections({ heading }: { heading: string }) {
  return (
    <div className="mt-10">
      <h2 className="text-h5 font-heading font-semibold text-neutral-white">{heading}</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {COLLECTIONS.map((collection) => (
          <li key={collection.slug}>
            <Link
              href={`/collections/${collection.slug}`}
              className={cn(
                accessibility.focusRing,
                'inline-flex min-h-10 items-center rounded-full border border-neutral-titanium/30 bg-bg-secondary/60 px-4 text-body-sm font-body text-neutral-light-gray transition-colors duration-300 hover:border-accent-primary/40 hover:text-accent-primary'
              )}
            >
              {collection.title}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-body-sm font-body text-neutral-silver">
        Looking for something specific that isn’t listed?{' '}
        <Link href="/support/contact?type=sales" className="font-semibold text-accent-primary hover:underline">
          Ask our team
        </Link>
        .
      </p>
    </div>
  );
}
