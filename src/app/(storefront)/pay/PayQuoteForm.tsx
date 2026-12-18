'use client';

import { useState } from 'react';
import { buttonVariants, cn, inputVariants, spacing } from '@/design';
import { postStripeJson } from '@/lib/stripe/hostedUrl';

export default function PayQuoteForm() {
  const [reference, setReference] = useState('');
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await postStripeJson('/api/stripe/payment-link', {
      reference,
      email,
    });

    if (result.ok && result.url) {
      window.location.assign(result.url);
      return;
    }

    setIsError(!result.ok);
    setMessage(result.message);
    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-8 flex max-w-lg flex-col gap-4 text-left" noValidate>
      <div>
        <label htmlFor="quote-reference" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Quote reference
        </label>
        <input
          id="quote-reference"
          name="reference"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
          autoComplete="off"
          required
          placeholder="PTN-XXXXXXXX"
          className={inputVariants.base}
        />
      </div>
      <div>
        <label htmlFor="quote-email" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Email on the quote
        </label>
        <input
          id="quote-email"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
          className={inputVariants.base}
        />
      </div>
      <button type="submit" disabled={pending} aria-busy={pending} className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-md')}>
        {pending ? 'Starting payment…' : 'Continue to secure payment'}
      </button>
      {message && (
        <p role={isError ? 'alert' : 'status'} className={cn('text-body-sm font-body', isError ? 'text-error' : 'text-neutral-light-gray')}>
          {message}
        </p>
      )}
    </form>
  );
}
