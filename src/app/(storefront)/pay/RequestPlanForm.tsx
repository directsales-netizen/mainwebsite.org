'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { buttonVariants, cn, inputVariants, spacing } from '@/design';
import {
  PAYMENT_METHOD_LABELS,
  PLAN_OPTIONS,
  isPlanOption,
  planPriceUsd,
  planSelectLabel,
  type PlanOption,
} from '@/lib/purchases/plans';

const COPY = {
  en: {
    name: 'Name',
    businessName: 'Business name',
    email: 'Email',
    phone: 'Phone',
    plan: 'Package',
    amountQuote: 'Amount from the written quote (USD)',
    amountCatalog: 'Package amount (USD)',
    payment: 'Preferred payment method',
    paypal: PAYMENT_METHOD_LABELS.paypal_invoice,
    zelle: PAYMENT_METHOD_LABELS.zelle,
    submit: 'Request this plan',
    pending: 'Sending request…',
    error: 'Unable to save this request.',
    network: 'Unable to reach the server. Please try again.',
  },
  es: {
    name: 'Nombre',
    businessName: 'Nombre del negocio',
    email: 'Correo electrónico',
    phone: 'Teléfono',
    plan: 'Paquete seleccionado',
    amountQuote: 'Monto de la cotización escrita (USD)',
    amountCatalog: 'Monto del paquete (USD)',
    payment: 'Método de pago preferido',
    paypal: 'Factura de PayPal',
    zelle: 'Zelle',
    submit: 'Solicitar este paquete',
    pending: 'Enviando solicitud…',
    error: 'No se pudo guardar esta solicitud.',
    network: 'No se pudo conectar con el servidor. Inténtelo de nuevo.',
  },
} as const;

function catalogAmountValue(plan: PlanOption): string {
  const price = planPriceUsd(plan);
  return price === null ? '' : String(price);
}

export default function RequestPlanForm({
  initialPlan,
  locale = 'en',
}: {
  initialPlan: PlanOption;
  locale?: 'en' | 'es';
}) {
  const router = useRouter();
  const copy = COPY[locale];

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [plan, setPlan] = useState<PlanOption>(initialPlan);
  const [amount, setAmount] = useState(() => catalogAmountValue(initialPlan));
  const [paymentMethod, setPaymentMethod] = useState<'paypal_invoice' | 'zelle'>('paypal_invoice');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedPrice = planPriceUsd(plan);
  const amountLocked = selectedPrice !== null;
  const amountLabel = useMemo(
    () => (amountLocked ? copy.amountCatalog : copy.amountQuote),
    [amountLocked, copy.amountCatalog, copy.amountQuote]
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/purchases/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          businessName,
          email,
          phone,
          plan,
          amount: amountLocked ? String(selectedPrice) : amount,
          paymentMethod,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? copy.error);
        setPending(false);
        return;
      }
      const thanks = new URLSearchParams();
      if (locale === 'es') thanks.set('lang', 'es');
      if (typeof body.id === 'string') thanks.set('ref', body.id);
      const query = thanks.toString();
      router.push(query ? `/pay/thanks?${query}` : '/pay/thanks');
    } catch {
      setError(copy.network);
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-lg flex-col gap-4 text-left" noValidate>
      <div>
        <label htmlFor="plan-name" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          {copy.name}
        </label>
        <input id="plan-name" name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required className={inputVariants.base} />
      </div>
      <div>
        <label htmlFor="plan-business" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          {copy.businessName}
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
          {copy.email}
        </label>
        <input id="plan-email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required className={inputVariants.base} />
      </div>
      <div>
        <label htmlFor="plan-phone" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          {copy.phone}
        </label>
        <input id="plan-phone" name="phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" required className={inputVariants.base} />
      </div>
      <div>
        <label htmlFor="plan-selected" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          {copy.plan}
        </label>
        <select
          id="plan-selected"
          name="plan"
          value={plan}
          onChange={(event) => {
            const next = event.target.value;
            if (!isPlanOption(next)) return;
            setPlan(next);
            const nextPrice = planPriceUsd(next);
            setAmount(nextPrice === null ? '' : String(nextPrice));
          }}
          required
          className={inputVariants.base}
        >
          {PLAN_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {planSelectLabel(option, locale)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="plan-amount" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          {amountLabel}
        </label>
        <input
          id="plan-amount"
          name="amount"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          readOnly={amountLocked}
          required
          className={inputVariants.base}
        />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-label-md font-body text-neutral-light-gray">{copy.payment}</legend>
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
              {method === 'paypal_invoice' ? copy.paypal : copy.zelle}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={pending} aria-busy={pending} className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-md')}>
        {pending ? copy.pending : copy.submit}
      </button>
      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}
    </form>
  );
}
