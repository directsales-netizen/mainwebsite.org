import Link from 'next/link';
import type { PublicProduct } from '@/types/product';
import { buttonVariants, cn, spacing } from '@/design';

export default function BuyNowButton({ product, disabled }: { product: PublicProduct; disabled?: boolean }) {
  if (disabled) {
    return (
      <button type="button" disabled className={cn(buttonVariants.secondary, spacing.buttonPadding, 'mt-2 w-full text-body-sm')}>
        Request this plan
      </button>
    );
  }

  return (
    <Link
      href="/pay?plan=Other"
      aria-label={`Request this plan for ${product.title}`}
      className={cn(buttonVariants.secondary, spacing.buttonPadding, 'mt-2 inline-flex w-full items-center justify-center text-body-sm')}
    >
      Request this plan
    </Link>
  );
}
