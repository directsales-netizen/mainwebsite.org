import type { Metadata } from 'next';
import { getProducts } from '@/lib/api';
import { first, type RawSearchParams } from '@/lib/filters';
import ClearBloomProductCard from '@/components/clearbloom/ProductCard';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search SAMPLE ClearBloom listings.',
};

export default async function ClearBloomSearchPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const raw = await searchParams;
  const query = (first(raw.q) ?? '').trim().slice(0, 100);
  const results = query ? await getProducts({ store: 'clearbloom', search: query, sort: 'popular' }) : null;

  return (
    <section className="cb-section">
      <div className="cb-container">
        <h1>Search ClearBloom</h1>
        <form role="search" action="/clearbloom/search" method="get" className="cb-card" style={{ marginTop: '1rem' }}>
          <label className="cb-label" htmlFor="cb-q">
            Search SAMPLE listings
          </label>
          <input id="cb-q" className="cb-field cb-focus" type="search" name="q" defaultValue={query} />
          <button type="submit" className="cb-btn cb-focus" style={{ marginTop: '0.8rem' }}>
            Search
          </button>
        </form>
        {results && (
          <div style={{ marginTop: '1.25rem' }}>
            <p className="cb-muted" role="status">
              {results.total === 0 ? `No SAMPLE listings match “${query}”.` : `${results.total} match${results.total === 1 ? '' : 'es'}`}
            </p>
            <div className="cb-grid cb-grid-3" style={{ marginTop: '1rem' }}>
              {results.products.map((product) => (
                <ClearBloomProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
