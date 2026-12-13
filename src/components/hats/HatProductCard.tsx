import Link from 'next/link';
import type { PublicProduct } from '@/types/product';
import { getHatDetail } from '@/lib/hatDetails';
import { cn } from '@/design';
import HatPortrait from './HatPortrait';

/**
 * The hats-collection card — deliberately not src/components/shop/ProductCard,
 * which is hard-wired to condition-grade badges ("Grade A · 85% battery
 * health") that have no meaning for a new, non-refurbished piece.
 */
export default function HatProductCard({ product }: { product: PublicProduct }) {
  const detail = getHatDetail(product.slug);

  return (
    <Link
      href={`/shop/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-sm border border-neutral-titanium/15 bg-bg-secondary/40 transition-colors duration-500 hover:border-accent-primary/25"
    >
      <HatPortrait
        variant={detail?.portrait ?? 'obsidian'}
        className="aspect-[4/5] w-full transition-transform duration-700 ease-out group-hover:scale-[1.02]"
      />
      <div className="flex flex-1 flex-col gap-3 px-6 py-7 tablet:px-7">
        <h3 className="text-h5 font-heading font-semibold tracking-tight text-neutral-white">{product.title}</h3>
        <p className="text-body-sm font-body leading-6 text-neutral-silver">
          {detail?.shortDescription ?? product.imageAlt}
        </p>
        <div className={cn('mt-auto flex items-center justify-between pt-5')}>
          <span className="text-h6 font-heading font-semibold text-neutral-white">${product.price}</span>
          <span className="text-label-sm font-body font-medium uppercase tracking-[0.18em] text-accent-primary transition-colors duration-300 group-hover:text-neutral-white">
            View piece &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}
