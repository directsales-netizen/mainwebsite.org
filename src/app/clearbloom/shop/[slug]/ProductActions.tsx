'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { PublicProduct } from '@/types/product';
import { useCart } from '@/lib/cart/CartContext';

export default function ClearBloomProductActions({ product }: { product: PublicProduct }) {
  const { addItem, ordersPaused } = useCart();
  const [added, setAdded] = useState(false);

  return (
    <div className="cb-actions">
      <button
        type="button"
        className="cb-btn cb-focus"
        disabled={ordersPaused || product.availability === 'out-of-stock'}
        onClick={() => {
          addItem(product);
          setAdded(true);
        }}
      >
        {added ? 'Added to cart' : 'Add to cart'}
      </button>
      <Link href="/clearbloom/cart" className="cb-btn-secondary cb-focus">
        Go to cart
      </Link>
    </div>
  );
}
