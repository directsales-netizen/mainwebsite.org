import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductBySlug } from '@/lib/api';
import ClearBloomPrice from '@/components/clearbloom/Price';
import ClearBloomProductActions from './ProductActions';
import AquaticBackdrop from '@/components/clearbloom/AquaticBackdrop';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug, 'clearbloom');
  return {
    title: product?.title ?? 'Listing',
    description: product?.description ?? 'ClearBloom listing',
  };
}

export default async function ClearBloomProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug, 'clearbloom');
  if (!product) notFound();

  return (
    <section className="cb-section" style={{ position: 'relative', overflow: 'hidden' }}>
      <AquaticBackdrop plants={false} />
      <div className="cb-container" style={{ position: 'relative', zIndex: 1 }}>
        <p>
          <Link href="/clearbloom/shop" className="cb-focus">
            Back to store
          </Link>
        </p>
        <div className="cb-grid cb-grid-2" style={{ marginTop: '1rem' }}>
          <div className="cb-product-art" role="img" aria-label={product.imageAlt} style={{ minHeight: '18rem' }}>
            SAMPLE photo pending
          </div>
          <div className="cb-card">
            {product.sample && <span className="cb-sample">SAMPLE</span>}
            <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>{product.title}</h1>
            <p className="cb-muted">
              {product.aquaticCategory ?? product.category}
              {product.fishSpecies ? ` · ${product.fishSpecies}` : ''}
              {product.fishSex ? ` · ${product.fishSex}` : ''}
              {product.saleUnit ? ` · ${product.saleUnit}` : ''}
            </p>
            <p style={{ fontSize: '1.2rem', margin: '0.8rem 0' }}>
              <ClearBloomPrice price={product.price} sample={product.sample} />
            </p>
            <p className="cb-lead">{product.description}</p>
            {product.liveAnimal && (
              <p className="cb-muted" style={{ marginTop: '0.8rem' }}>
                Live fish: local delivery or live-fish overnight shipping is required at checkout. Handling notes are placeholders until owner policy copy is supplied.
              </p>
            )}
            <ClearBloomProductActions product={product} />
          </div>
        </div>
      </div>
    </section>
  );
}
