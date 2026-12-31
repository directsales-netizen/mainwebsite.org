'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { buttonVariants, cn, inputVariants, spacing } from '@/design';
import { PAYMENT_METHOD_LABELS, PLAN_OPTIONS, isPlanOption, type PlanOption } from '@/lib/purchases/plans';

export default function RequestPlanForm({ initialPlan }: { initialPlan: PlanOption }) {
  const router = useRouter();

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [plan, setPlan] = useState<PlanOption>(initialPlan);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'paypal_invoice' | 'zelle'>('paypal_invoice');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/purchases/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, businessName, email, phone, plan, amount, paymentMethod }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? 'Unable to save this request.');
        setPending(false);
        return;
      }
      router.push(`/pay/thanks?ref=${encodeURIComponent(body.id)}`);
    } catch {
      setError('Unable to reach the server. Please try again.');
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-lg flex-col gap-4 text-left" noValidate>
      <div>
        <label htmlFor="plan-name" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Name
        </label>
        <input id="plan-name" name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required className={inputVariants.base} />
      </div>
      <div>
        <label htmlFor="plan-business" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Business name
        </label>
        <input
          id="plan-business"
          name="businessName"
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
          autoComplete="organization"
          required
          className={inputVariants.base}
        />
      </div>
      <div>
        <label htmlFor="plan-email" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Email
        </label>
        <input id="plan-email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required className={inputVariants.base} />
      </div>
      <div>
        <label htmlFor="plan-phone" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Phone
        </label>
        <input id="plan-phone" name="phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" required className={inputVariants.base} />
      </div>
      <div>
        <label htmlFor="plan-selected" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Package
        </label>
        <select
          id="plan-selected"
          name="plan"
          value={plan}
          onChange={(event) => {
            const next = event.target.value;
            if (isPlanOption(next)) setPlan(next);
          }}
          required
          className={inputVariants.base}
        >
          {PLAN_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="plan-amount" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Amount from the written quote (USD)
        </label>
        <input
          id="plan-amount"
          name="amount"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          required
          className={inputVariants.base}
        />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-label-md font-body text-neutral-light-gray">Preferred payment method</legend>
        <div className="flex flex-col gap-2">
          {(['paypal_invoice', 'zelle'] as const).map((method) => (
            <label key={method} className="flex items-center gap-2 text-body-sm font-body text-neutral-light-gray">
              <input
                type="radio"
                name="paymentMethod"
                value={method}
                checked={paymentMethod === method}
                onChange={() => setPaymentMethod(method)}
              />
              {PAYMENT_METHOD_LABELS[method]}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={pending} aria-busy={pending} className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-md')}>
        {pending ? 'Sending request…' : 'Request this plan'}
      </button>
      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}
    </form>
  );
}
