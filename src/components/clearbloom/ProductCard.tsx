'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { PublicProduct } from '@/types/product';
import { useCart } from '@/lib/cart/CartContext';
import ClearBloomPrice from '@/components/clearbloom/Price';

export default function ClearBloomProductCard({ product }: { product: PublicProduct }) {
  const { addItem, ordersPaused } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addItem(product);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  }

  return (
    <article className="cb-card">
      <Link href={`/clearbloom/shop/${product.slug}`} className="cb-focus" style={{ textDecoration: 'none' }}>
        <div className="cb-product-art" role="img" aria-label={product.imageAlt}>
          SAMPLE photo pending
        </div>
        {product.sample && <span className="cb-sample">SAMPLE</span>}
        <h3 style={{ marginTop: '0.6rem' }}>{product.title}</h3>
      </Link>
      <p className="cb-muted" style={{ margin: '0.35rem 0' }}>
        {product.aquaticCategory ?? product.category}
        {product.fishSex ? ` · ${product.fishSex}` : ''}
        {product.saleUnit ? ` · ${product.saleUnit}` : ''}
      </p>
      <p style={{ margin: '0.4rem 0 0.9rem' }}>
        <ClearBloomPrice price={product.price} sample={product.sample} />
      </p>
      <button type="button" className="cb-btn cb-focus" onClick={handleAdd} disabled={ordersPaused || product.availability === 'out-of-stock'}>
        {added ? 'Added' : 'Add to cart'}
      </button>
    </article>
  );
}
