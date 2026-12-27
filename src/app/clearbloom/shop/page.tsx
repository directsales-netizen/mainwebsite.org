import type { Metadata } from 'next';
import Link from 'next/link';
import { getProducts } from '@/lib/api';
import { first, type RawSearchParams } from '@/lib/filters';
import { CLEARBLOOM_CATEGORIES, type ClearBloomCategory, type FishSex, type SaleUnit } from '@/types/product';
import ClearBloomProductCard from '@/components/clearbloom/ProductCard';
import ClearBloomReveal from '@/components/clearbloom/Reveal';

export const metadata: Metadata = {
  title: 'Store',
  description: 'Browse SAMPLE ClearBloom plants, fish, and decorations.',
};

function parseCategory(value: string | undefined): ClearBloomCategory | undefined {
  return CLEARBLOOM_CATEGORIES.includes(value as ClearBloomCategory) ? (value as ClearBloomCategory) : undefined;
}

export default async function ClearBloomShopPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const raw = await searchParams;
  const category = parseCategory(first(raw.category));
  const search = first(raw.search)?.trim();
  const fishSex = first(raw.sex);
  const saleUnit = first(raw.unit);
  const page = Number(first(raw.page) ?? '1');

  const { products, total, page: currentPage, totalPages } = await getProducts({
    store: 'clearbloom',
    aquaticCategory: category,
    search,
    fishSex: fishSex === 'male' || fishSex === 'female' ? (fishSex as FishSex) : undefined,
    saleUnit: saleUnit === 'single' || saleUnit === 'bundle' ? (saleUnit as SaleUnit) : undefined,
    page: Number.isFinite(page) ? page : 1,
    sort: 'newest',
  });

  const query = new URLSearchParams();
  if (category) query.set('category', category);
  if (search) query.set('search', search);
  if (fishSex) query.set('sex', fishSex);
  if (saleUnit) query.set('unit', saleUnit);

  return (
    <section className="cb-section">
      <div className="cb-container">
        <p className="cb-kicker">Store</p>
        <h1>ClearBloom catalog</h1>
        <p className="cb-lead">SAMPLE listings only. Filter by category, sex, or single vs bundle.</p>

        <div className="cb-shop-layout" style={{ marginTop: '1.5rem' }}>
          <form className="cb-card" method="get" action="/clearbloom/shop">
            <label className="cb-label" htmlFor="cb-search">
              Search
            </label>
            <input id="cb-search" className="cb-field cb-focus" name="search" defaultValue={search} placeholder="Guppy, plant, cave…" />

            <label className="cb-label" htmlFor="cb-category" style={{ marginTop: '0.9rem' }}>
              Category
            </label>
            <select id="cb-category" className="cb-select cb-focus" name="category" defaultValue={category ?? ''}>
              <option value="">All</option>
              {CLEARBLOOM_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <label className="cb-label" htmlFor="cb-sex" style={{ marginTop: '0.9rem' }}>
              Fish sex
            </label>
            <select id="cb-sex" className="cb-select cb-focus" name="sex" defaultValue={fishSex ?? ''}>
              <option value="">Any</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>

            <label className="cb-label" htmlFor="cb-unit" style={{ marginTop: '0.9rem' }}>
              Sale unit
            </label>
            <select id="cb-unit" className="cb-select cb-focus" name="unit" defaultValue={saleUnit ?? ''}>
              <option value="">Any</option>
              <option value="single">Single</option>
              <option value="bundle">Bundle</option>
            </select>

            <button type="submit" className="cb-btn cb-focus" style={{ marginTop: '1rem', width: '100%' }}>
              Apply filters
            </button>
          </form>

          <div>
            <p className="cb-muted" role="status">
              {total === 0 ? 'No SAMPLE listings match these filters.' : `${total} SAMPLE listing${total === 1 ? '' : 's'}`}
            </p>
            <div className="cb-grid cb-grid-2" style={{ marginTop: '1rem' }}>
              {products.map((product, index) => (
                <ClearBloomReveal key={product.id} delay={index * 0.03}>
                  <ClearBloomProductCard product={product} />
                </ClearBloomReveal>
              ))}
            </div>
            {totalPages > 1 && (
              <p style={{ marginTop: '1rem' }}>
                {currentPage > 1 && (
                  <Link href={`/clearbloom/shop?${new URLSearchParams({ ...Object.fromEntries(query), page: String(currentPage - 1) })}`} className="cb-focus">
                    Previous
                  </Link>
                )}{' '}
                Page {currentPage} of {totalPages}{' '}
                {currentPage < totalPages && (
                  <Link href={`/clearbloom/shop?${new URLSearchParams({ ...Object.fromEntries(query), page: String(currentPage + 1) })}`} className="cb-focus">
                    Next
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
