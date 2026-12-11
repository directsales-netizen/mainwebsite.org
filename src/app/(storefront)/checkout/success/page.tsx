import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonVariants, spacing, cn } from '@/design';
import ClearCartOnMount from './ClearCartOnMount';
import { resolvePaymentView } from '@/lib/checkout/resolvePaymentView';
import type { PaymentView } from '@/lib/checkout/paymentOutcome';

export const metadata: Metadata = {
  title: 'Order Confirmed — Premium TechNoir',
  robots: { index: false },
};

interface Props {
  searchParams: Promise<{
    status?: string;
    redirect_status?: string;
    payment_intent?: string;
    session_id?: string;
    provider?: string;
    ref?: string;
  }>;
}

export default async function CheckoutSuccessPage({ searchParams }: Props) {
  const view = await resolvePaymentView(await searchParams);

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-xl text-center')}>
      {view === 'succeeded' && <ClearCartOnMount />}
      <h1 className="text-h2 font-heading font-bold text-neutral-white">{titleFor(view)}</h1>
      <p className="mt-4 text-body-md font-body text-neutral-light-gray">{bodyFor(view)}</p>
      <div className="mt-8 flex justify-center gap-3">
        {view === 'failed' ? (
          <Link href="/checkout" className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-sm')}>
            Return to Checkout
          </Link>
        ) : (
          <Link href="/account/orders" className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-sm')}>
            View Order History
          </Link>
        )}
        <Link href="/shop" className={cn(buttonVariants.ghost, spacing.buttonPadding, 'text-body-sm')}>
          Continue Shopping
        </Link>
      </div>
    </section>
  );
}

function titleFor(view: PaymentView): string {
  if (view === 'pending') return 'Your payment is being confirmed';
  if (view === 'failed') return 'Payment was not completed';
  return 'Thank you for your order';
}

function bodyFor(view: PaymentView): string {
  if (view === 'pending') {
    return "Your payment was submitted and the processor is still confirming it — this usually takes a few minutes. Please don't pay again. We'll email your order confirmation as soon as it's confirmed.";
  }
  if (view === 'failed') {
    return 'No completed payment was found for this visit, so nothing was recorded as an order. Your cart is unchanged if you still want to check out.';
  }
  return "Your payment was successful. A confirmation email is on its way, and you can track your order from your account's order history once it's processed.";
}
