'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { PublicProduct } from '@/types/product';
import { buttonVariants, cn, spacing } from '@/design';
import { useCart } from '@/lib/cart/CartContext';
import { postStripeJson } from '@/lib/stripe/hostedUrl';

export default function BuyNowButton({ product, disabled }: { product: PublicProduct; disabled?: boolean }) {
  const router = useRouter();
  const { addItem } = useCart();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function handleBuy() {
    setPending(true);
    setMessage(null);
    const result = await postStripeJson('/api/stripe/checkout', {
      items: [{ productId: product.id, quantity: 1 }],
    });

    if (result.ok && result.url) {
      window.location.assign(result.url);
      return;
    }

    if (result.code === 'inquiry_only') {
      addItem(product);
      router.push('/checkout');
      return;
    }

    setIsError(!result.ok);
    setMessage(result.message);
    setPending(false);
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={disabled || pending}
        onClick={handleBuy}
        aria-busy={pending}
        aria-describedby={message ? `buy-${product.id}-status` : undefined}
        className={cn(buttonVariants.secondary, spacing.buttonPadding, 'w-full text-body-sm')}
      >
        {pending ? 'Starting checkout…' : 'Buy Now'}
      </button>
      {message && (
        <p id={`buy-${product.id}-status`} role={isError ? 'alert' : 'status'} className={cn('mt-2 text-caption font-body', isError ? 'text-error' : 'text-neutral-light-gray')}>
          {message}
        </p>
      )}
    </div>
  );
}
