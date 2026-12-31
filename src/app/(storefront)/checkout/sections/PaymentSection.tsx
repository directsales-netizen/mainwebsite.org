'use client';

import Link from 'next/link';
import { accessibility, cn } from '@/design';

/** Card checkout is no longer offered. Plan requests are handled on /pay. */
export default function PaymentSection() {
  return (
    <p className="text-body-sm font-body text-neutral-light-gray">
      Card checkout is not available.{' '}
      <Link href="/pay" className={cn(accessibility.focusRing, 'text-accent-primary hover:underline')}>
        Request this plan
      </Link>{' '}
      and we will send a PayPal invoice or Zelle payment request.
    </p>
  );
}
