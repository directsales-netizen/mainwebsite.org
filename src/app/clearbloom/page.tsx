import Link from 'next/link';
import { getProducts } from '@/lib/api';
import AquaticBackdrop from '@/components/clearbloom/AquaticBackdrop';
import ClearBloomReveal from '@/components/clearbloom/Reveal';
import ClearBloomProductCard from '@/components/clearbloom/ProductCard';

export default async function ClearBloomLandingPage() {
  const { products } = await getProducts({ store: 'clearbloom', sort: 'popular', page: 1 });
  const featured = products.slice(0, 6);

  return (
    <>
      <section className="cb-hero">
        <AquaticBackdrop />
        <div className="cb-container cb-hero-copy">
          <p className="cb-kicker">ClearBloom Aquatics</p>
          <h1>A quieter way to shop plants, fish, and aquariums.</h1>
          <p className="cb-lead">
            ClearBloom is the aquatic section of Premium TechNoir. Browse water and pond plants, live fish, and
            decorations. Choose local delivery in Hialeah and Miami, or shipping.
          </p>
          <div className="cb-actions">
            <Link href="/clearbloom/shop" className="cb-btn cb-focus">
              Shop the store
            </Link>
            <Link href="/clearbloom/cart" className="cb-btn-secondary cb-focus">
              View cart
            </Link>
          </div>
        </div>
      </section>

      <section className="cb-section">
        <div className="cb-container">
          <ClearBloomReveal>
            <h2>Shop by category</h2>
            <p className="cb-muted">Every listing below is SAMPLE placeholder data until the catalog team supplies real products.</p>
          </ClearBloomReveal>
          <div className="cb-grid cb-grid-3" style={{ marginTop: '1.25rem' }}>
            {[
              { href: '/clearbloom/shop?category=Plants', title: 'Plants', copy: 'Water and pond plants.' },
              { href: '/clearbloom/shop?category=Fish', title: 'Fish', copy: 'Guppies, koi goldfish, and bettas, as singles or bundles.' },
              { href: '/clearbloom/shop?category=Decorations', title: 'Decorations', copy: 'Aquarium decorations.' },
            ].map((item, index) => (
              <ClearBloomReveal key={item.href} delay={index * 0.06}>
                <Link href={item.href} className="cb-card cb-focus" style={{ display: 'block', textDecoration: 'none' }}>
                  <h3>{item.title}</h3>
                  <p className="cb-muted">{item.copy}</p>
                </Link>
              </ClearBloomReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="cb-section">
        <div className="cb-container">
          <ClearBloomReveal>
            <h2>Featured SAMPLE listings</h2>
          </ClearBloomReveal>
          <div className="cb-grid cb-grid-3" style={{ marginTop: '1.25rem' }}>
            {featured.map((product, index) => (
              <ClearBloomReveal key={product.id} delay={index * 0.04}>
                <ClearBloomProductCard product={product} />
              </ClearBloomReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="cb-section">
        <div className="cb-container cb-grid cb-grid-2">
          <ClearBloomReveal>
            <div className="cb-card">
              <h2>Local delivery</h2>
              <p className="cb-muted">
                Local delivery is limited to a configurable list of Hialeah and Miami-area ZIP codes. Checkout checks the ZIP before an order can continue.
              </p>
            </div>
          </ClearBloomReveal>
          <ClearBloomReveal delay={0.08}>
            <div className="cb-card">
              <h2>Shipping live fish</h2>
              <p className="cb-muted">
                Live fish shipments use a dedicated overnight option and extra handling notes. Final carrier terms will be confirmed when real listings go live.
              </p>
            </div>
          </ClearBloomReveal>
        </div>
      </section>
    </>
  );
}
