import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonVariants, spacing, cn } from '@/design';

export const metadata: Metadata = {
  title: 'Checkout Cancelled — Premium TechNoir',
};

export default function CheckoutCancelPage() {
  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-xl text-center')}>
      <h1 className="text-h2 font-heading font-bold text-neutral-white">Checkout cancelled</h1>
      <p className="mt-4 text-body-md font-body text-neutral-light-gray">
        No payment was made and your card was not charged. Your cart is still saved if you were buying a listed device.
        An approved quote was not paid either — you can open it again with the same reference.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 tablet:flex-row">
        <Link href="/checkout" className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-sm')}>
          Return to Checkout
        </Link>
        <Link href="/pay" className={cn(buttonVariants.secondary, spacing.buttonPadding, 'text-body-sm')}>
          Pay an approved quote
        </Link>
        <Link href="/shop" className={cn(buttonVariants.ghost, spacing.buttonPadding, 'text-body-sm')}>
          Continue Shopping
        </Link>
      </div>
    </section>
  );
}
