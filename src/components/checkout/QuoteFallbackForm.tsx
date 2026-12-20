'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useCart } from '@/lib/cart/CartContext';
import { buildMailtoLink, SUPPORT_EMAIL_DEFAULT } from '@/lib/quote/quote';
import { buttonVariants, cardVariants, cn, inputVariants, spacing } from '@/design';

interface Props {
  /** Shown above the form to explain why the quote path is in use. */
  notice?: string;
  supportEmail?: string;
  prefillName?: string;
  prefillEmail?: string;
}

type Submitted = { reference: string; stored: boolean };

/**
 * The request/quote form: submits cart items (ids + quantities only; the server
 * re-prices from the catalog) to POST /api/quote. When backed by Cloudflare D1,
 * returns stored: true and displays "Quote request received".
 */
export default function QuoteFallbackForm({
  notice,
  supportEmail = SUPPORT_EMAIL_DEFAULT,
  prefillName = '',
  prefillEmail = '',
}: Props) {
  const { items, clear } = useCart();
  const [name, setName] = useState(prefillName);
  const [email, setEmail] = useState(prefillEmail);
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState(''); // honeypot — real users never see or fill this
  const [error, setError] = useState<string | null>(null);
  const [apiFailed, setApiFailed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<Submitted | null>(null);

  const mailto = buildMailtoLink(
    items.map((item) => ({
      productId: item.productId,
      title: item.title,
      price: item.price,
      quantity: item.quantity,
      availabilityRequest: item.availability === 'out-of-stock',
    })),
    supportEmail
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setApiFailed(false);
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          notes,
          website,
          items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { reference?: string; stored?: boolean; error?: string }
        | null;
      if (!response.ok || !data?.reference) {
        if (response.status === 400 && data?.error) setError(data.error);
        else {
          setError('We could not send your request right now.');
          setApiFailed(true);
        }
        return;
      }
      setSubmitted({ reference: data.reference, stored: data.stored === true });
      clear();
    } catch {
      setError('We could not send your request right now.');
      setApiFailed(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className={cn(cardVariants.base, 'flex flex-col gap-3 text-center')}>
        <h2 className="text-h5 font-heading font-semibold text-neutral-white">
          {submitted.stored ? 'Quote request received' : 'Quote request recorded (test mode)'}
        </h2>
        <p className="text-body-sm font-body text-neutral-light-gray">
          Reference <strong>{submitted.reference}</strong>.{' '}
          {submitted.stored
            ? 'Our team will review it and reply by email.'
            : 'This environment is not delivering requests to the team yet. To reach us now, email us directly.'}
        </p>
        {!submitted.stored && (
          <a href={`mailto:${supportEmail}`} className={cn(buttonVariants.primary, spacing.buttonPadding, 'self-center text-body-sm')}>
            Email {supportEmail}
          </a>
        )}
        <Link href="/shop" className={cn(buttonVariants.ghost, spacing.buttonPadding, 'self-center text-body-sm')}>
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={cn(cardVariants.base, 'flex flex-col gap-4')}>
      {notice && <p className="text-body-sm font-body text-neutral-light-gray">{notice}</p>}

      <div>
        <label htmlFor="quote-name" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Full Name
        </label>
        <input
          id="quote-name"
          type="text"
          required
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputVariants.base}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="quote-email" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Email
          </label>
          <input
            id="quote-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputVariants.base}
          />
        </div>
        <div>
          <label htmlFor="quote-phone" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Phone (optional)
          </label>
          <input
            id="quote-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputVariants.base}
          />
        </div>
      </div>

      <div>
        <label htmlFor="quote-notes" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Notes (optional)
        </label>
        <textarea
          id="quote-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={cn(inputVariants.base, 'resize-none')}
        />
      </div>

      {/* Honeypot: hidden from people and assistive tech. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="quote-website">Website</label>
        <input id="quote-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {items.some((item) => item.availability === 'out-of-stock') && (
        <p className="text-body-sm font-body text-neutral-light-gray">
          Items that are out of stock are sent as an availability request: we will tell you whether we can get them. This is not an order.
        </p>
      )}
      {items.length === 0 && (
        <p className="text-body-sm font-body text-neutral-silver">Your cart is empty — add something from the shop first.</p>
      )}
      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}
      {apiFailed && (
        <p className="text-body-sm font-body text-neutral-light-gray">
          You can also{' '}
          <a href={mailto} className="text-accent-primary hover:underline">
            email your cart to {supportEmail}
          </a>
          .
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting || items.length === 0}
        className={cn(buttonVariants.primary, spacing.buttonPadding, 'self-start text-body-md')}
      >
        {isSubmitting ? 'Sending…' : 'Send Quote Request'}
      </button>
    </form>
  );
}
