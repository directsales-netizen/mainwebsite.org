'use client';

import { useState } from 'react';
import type { PublicProduct } from '@/types/product';
import type { HatDetail } from '@/lib/hatDetails';
import { buttonVariants, cn, spacing } from '@/design';
import { useCart } from '@/lib/cart/CartContext';
import Fade from '@/components/animations/Fade';
import HatPortrait from './HatPortrait';

export default function HatDetailClient({ product, detail }: { product: PublicProduct; detail: HatDetail }) {
  const { addItem, ordersPaused } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  return (
    <article className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] pb-24 pt-10 tablet:pb-28 tablet:pt-14')}>
      <div className="grid gap-10 desktop:grid-cols-[1.1fr_0.9fr] desktop:gap-16">
        <Fade variant="right">
          <HatPortrait variant={detail.portrait} className="aspect-[4/5] w-full rounded-sm desktop:aspect-[4/5]" />
        </Fade>

        <Fade variant="left" className="flex flex-col">
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.24em] text-accent-primary">
            Premium Tech Noir
          </p>
          <h1 className="mt-3 text-[clamp(2.25rem,4.5vw,3.5rem)] font-heading font-bold leading-[1.05] text-neutral-white">
            {product.title}
          </h1>
          <p className="mt-4 text-body-lg font-body leading-8 text-neutral-silver">{detail.shortDescription}</p>

          <div className="mt-6 flex items-baseline gap-3">
            <span className="text-h3 font-heading font-bold text-neutral-white">${product.price}</span>
            {product.availability !== 'in-stock' && (
              <span
                className={cn(
                  'text-caption font-body font-medium',
                  product.availability === 'out-of-stock' ? 'text-error' : 'text-warning'
                )}
              >
                {product.availability === 'out-of-stock' ? 'Out of stock' : 'Low stock'}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={product.availability === 'out-of-stock' || ordersPaused}
            onClick={handleAdd}
            className={cn(buttonVariants.primary, spacing.buttonPadding, 'mt-6 w-full tablet:w-auto')}
          >
            {ordersPaused ? 'Ordering paused' : product.availability === 'out-of-stock' ? 'Out of stock' : added ? 'Added to cart' : 'Add to cart'}
          </button>

          <p className="mt-10 text-body-md font-body leading-7 text-neutral-silver">{detail.story}</p>

          <div className="mt-10 grid gap-8 border-t border-neutral-titanium/15 pt-10 tablet:grid-cols-2">
            <div>
              <h2 className="text-label-sm font-body font-semibold uppercase tracking-[0.18em] text-neutral-white">Materials</h2>
              <ul className="mt-3 flex flex-col gap-2">
                {detail.materials.map((m) => (
                  <li key={m} className="text-body-sm font-body leading-6 text-neutral-silver">{m}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-label-sm font-body font-semibold uppercase tracking-[0.18em] text-neutral-white">Fit &amp; sizing</h2>
              <p className="mt-3 text-body-sm font-body leading-6 text-neutral-silver">{detail.fit}</p>
              <p className="mt-2 text-body-sm font-body leading-6 text-neutral-silver">{detail.sizing}</p>
            </div>
          </div>

          <div className="mt-8 border-t border-neutral-titanium/15 pt-8">
            <h2 className="text-label-sm font-body font-semibold uppercase tracking-[0.18em] text-neutral-white">Care</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {detail.care.map((c) => (
                <li key={c} className="text-body-sm font-body leading-6 text-neutral-silver">{c}</li>
              ))}
            </ul>
          </div>
        </Fade>
      </div>
    </article>
  );
}
