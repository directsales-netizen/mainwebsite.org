'use client';

import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, Lock } from 'lucide-react';
import { buttonVariants, cn, spacing } from '@/design';
import type { CheckoutAddress } from '../checkoutTypes';

/** Public by design — Paysafe's browser-side key for creating payment handles. Never the private API key. */
const publicKey = process.env.NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY;

const CHECKOUT_SCRIPT = 'https://hosted.paysafe.com/checkout/v2/paysafe.checkout.min.js';

// Minimal typing for the Paysafe Checkout v2 global
// (https://developer.paysafe.com/en/api-docs/paysafe-checkout/how-checkout-works/).
interface PaysafeCheckoutInstance {
  showSuccessScreen?: (message?: string) => void;
  showFailureScreen?: (message?: string) => void;
  close?: () => void;
}
interface PaysafeCheckoutResult {
  paymentHandleToken?: string;
  paymentMethod?: string;
}
interface PaysafeCheckoutError {
  code?: string;
  displayMessage?: string;
  detailedMessage?: string;
}
declare global {
  interface Window {
    paysafe?: {
      checkout?: {
        setup: (
          apiKey: string,
          options: Record<string, unknown>,
          resultCallback: (instance: PaysafeCheckoutInstance, error: PaysafeCheckoutError | null, result: PaysafeCheckoutResult | null) => void,
          closeCallback?: (stage?: string, expired?: boolean) => void
        ) => void;
      };
    };
  }
}

let scriptPromise: Promise<void> | null = null;
function loadCheckoutScript(): Promise<void> {
  if (window.paysafe?.checkout) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_SCRIPT;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error('Could not load the secure payment form.'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

interface Props {
  items: { productId: string; quantity: number }[];
  shippingAddress: CheckoutAddress;
  billingAddress: CheckoutAddress;
  notes: string;
  phone: string;
  /** Guest checkout only — logged-in identity comes from the session server-side. */
  guestEmail?: string;
  guestName?: string;
  totalLabel: string;
}

function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 1) return { firstName: parts[0] || 'Customer', lastName: parts[0] || 'Customer' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

/**
 * Card payment through Paysafe Checkout — Paysafe's own hosted payment
 * window, so card numbers are typed into Paysafe, never into this site.
 * Flow: /api/checkout/paysafe/start (server prices the cart, issues a
 * merchantRefNum) → Paysafe Checkout returns a paymentHandleToken →
 * /api/checkout/paysafe/pay (server charges it and verifies the result).
 * Only the pay route's response decides whether the order is placed.
 */
export default function PaysafeSection({ items, shippingAddress, billingAddress, notes, phone, guestEmail, guestName, totalLabel }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Guards against a second payment attempt while one is in flight or done.
  const settledRef = useRef(false);

  const startPayment = useCallback(async () => {
    if (busy || !publicKey) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    settledRef.current = false;

    try {
      await loadCheckoutScript();
      const response = await fetch('/api/checkout/paysafe/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          shippingAddress: {
            line1: shippingAddress.line1,
            line2: shippingAddress.line2 || undefined,
            city: shippingAddress.city,
            state: shippingAddress.state,
            zip: shippingAddress.zip,
          },
          notes,
          phone,
          email: guestEmail,
          name: guestName,
        }),
      });
      const start = (await response.json().catch(() => null)) as
        | { merchantRefNum?: string; amount?: number; currency?: string; environment?: string; customer?: { email: string; name: string }; error?: string }
        | null;
      if (!response.ok || !start?.merchantRefNum || !start.amount || !window.paysafe?.checkout) {
        setError(start?.error ?? 'Something went wrong starting checkout.');
        setBusy(false);
        return;
      }

      const { firstName, lastName } = splitName(start.customer?.name ?? '');

      window.paysafe.checkout.setup(
        publicKey,
        {
          amount: start.amount,
          currency: start.currency,
          merchantRefNum: start.merchantRefNum,
          environment: start.environment,
          customer: { firstName, lastName, email: start.customer?.email },
          billingAddress: {
            street: billingAddress.line1,
            street2: billingAddress.line2 || undefined,
            city: billingAddress.city,
            state: billingAddress.state,
            zip: billingAddress.zip,
            country: 'US',
          },
        },
        async (instance, checkoutError, result) => {
          if (checkoutError || !result?.paymentHandleToken) {
            setError(checkoutError?.displayMessage ?? 'The payment could not be completed. You have not been charged.');
            instance.showFailureScreen?.(checkoutError?.displayMessage);
            setBusy(false);
            return;
          }
          if (settledRef.current) return;
          settledRef.current = true;

          const payResponse = await fetch('/api/checkout/paysafe/pay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ merchantRefNum: start.merchantRefNum, paymentHandleToken: result.paymentHandleToken }),
          }).catch(() => null);
          const pay = (await payResponse?.json().catch(() => null)) as { status?: string; reference?: string; error?: string } | null;

          if (payResponse?.ok && pay?.status === 'COMPLETED' && pay.reference) {
            instance.showSuccessScreen?.('Payment received. Thank you!');
            router.push(`/checkout/success?provider=paysafe&ref=${encodeURIComponent(pay.reference)}`);
            return;
          }
          if (payResponse?.ok && pay?.status === 'COMPLETED') {
            instance.showSuccessScreen?.('Payment received. Thank you!');
            router.push('/checkout/success?status=pending');
            return;
          }
          if (payResponse?.ok && pay?.status === 'PENDING') {
            instance.showSuccessScreen?.('Payment submitted — we’re confirming it now.');
            router.push('/checkout/success?status=pending');
            return;
          }

          const message = pay?.error ?? 'Your payment could not be completed.';
          instance.showFailureScreen?.(message);
          setError(message);
          // A decline (402) may be retried with another card. Any other failure
          // means the outcome is unknown — keep the button locked so the
          // customer can't pay twice; the webhook settles it.
          if (payResponse?.status === 402) {
            settledRef.current = false;
            setBusy(false);
          }
        },
        () => {
          // Window closed. If no payment was submitted, nothing was charged.
          if (!settledRef.current) {
            setNotice('Payment window closed — you have not been charged.');
            setBusy(false);
          }
        }
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong starting checkout.');
      setBusy(false);
    }
  }, [busy, items, shippingAddress, billingAddress, notes, phone, guestEmail, guestName, router]);

  if (!publicKey) return null;

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}
      {notice && !error && (
        <p role="status" className="text-body-sm font-body text-neutral-silver">
          {notice}
        </p>
      )}

      <button
        type="button"
        onClick={startPayment}
        disabled={busy}
        aria-busy={busy}
        className={cn(buttonVariants.primary, spacing.buttonPadding, 'inline-flex items-center justify-center gap-2 text-body-sm disabled:cursor-not-allowed disabled:opacity-60')}
      >
        <CreditCard size={18} aria-hidden="true" />
        {busy ? 'Opening secure payment…' : `Pay ${totalLabel} by card`}
      </button>

      <p className="flex items-start gap-2 text-caption font-body text-neutral-silver">
        <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>Card details are entered in Paysafe’s secure payment window and never touch our servers.</span>
      </p>
    </div>
  );
}
