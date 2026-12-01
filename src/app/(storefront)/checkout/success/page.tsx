import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonVariants, spacing, cn } from '@/design';
import ClearCartOnMount from './ClearCartOnMount';

export const metadata: Metadata = {
  title: 'Order Confirmed — Premium TechNoir',
  robots: { index: false },
};

interface Props {
  searchParams: Promise<{ status?: string }>;
}

export default async function CheckoutSuccessPage({ searchParams }: Props) {
  // `pending` = the payment processor accepted the payment but is still
  // confirming it; the order is created when its webhook arrives.
  const isPending = (await searchParams).status === 'pending';

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-xl text-center')}>
      <ClearCartOnMount />
      <h1 className="text-h2 font-heading font-bold text-neutral-white">
        {isPending ? 'Your payment is being confirmed' : 'Thank you for your order'}
      </h1>
      <p className="mt-4 text-body-md font-body text-neutral-light-gray">
        {isPending ? (
          <>
            Your payment was submitted and the processor is still confirming it — this usually takes a few minutes.
            Please don&apos;t pay again. We&apos;ll email your order confirmation as soon as it&apos;s confirmed.
          </>
        ) : (
          <>
            Your payment was successful. A confirmation email is on its way, and you can track your order from your
            account&apos;s order history once it&apos;s processed.
          </>
        )}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/account/orders" className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-sm')}>
          View Order History
        </Link>
        <Link href="/shop" className={cn(buttonVariants.ghost, spacing.buttonPadding, 'text-body-sm')}>
          Continue Shopping
        </Link>
      </div>
    </section>
  );
}
