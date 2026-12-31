'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { PayPalButtons, PayPalScriptProvider } from '@paypal/react-paypal-js';
import { aiWebsitePackageById, planRequestHref } from '@/lib/aiWebsites/packages';
import { invoicePlanName, type AiWebsitesCopy, type PackageCopy } from '@/lib/aiWebsites/content';
import type { PublicMembershipConfig } from '@/lib/memberships/plans';
import { accessibility, buttonVariants, cn, inputVariants, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';

type BillingMode = 'once' | 'monthly';

const COPY = {
  en: {
    payOnce: 'Pay once',
    monthly: 'Monthly membership',
    perMonth: '/month',
    email: 'Email for the membership',
    comingSoon: 'Monthly billing coming soon — request via invoice',
    subscribe: 'Subscribe',
    approved: 'Membership approved. We saved the subscription and notified the team.',
    failed: 'Unable to save this membership. Request it by invoice instead.',
  },
  es: {
    payOnce: 'Pago único',
    monthly: 'Membresía mensual',
    perMonth: '/mes',
    email: 'Correo para la membresía',
    comingSoon: 'La facturación mensual estará disponible pronto — solicítela por factura',
    subscribe: 'Suscribirse',
    approved: 'Membresía aprobada. Guardamos la suscripción y avisamos al equipo.',
    failed: 'No se pudo guardar esta membresía. Solicítela por factura.',
  },
} as const;

function OneTimeCard({ item, copy }: { item: PackageCopy; copy: AiWebsitesCopy }) {
  const catalog = aiWebsitePackageById(item.id);
  const planName = invoicePlanName(item.id);
  const href = planRequestHref(planName, copy.locale);

  return (
    <GlassCard className="flex h-full flex-col p-6 tablet:p-8">
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.16em] text-accent-primary">{item.name}</p>
      <p className="mt-3 text-h3 font-heading font-bold text-neutral-white">{item.priceLabel}</p>
      <p className="mt-2 text-body-sm font-body text-neutral-silver">{item.meta}</p>
      <ul className="mt-5 flex flex-col gap-2">
        {item.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-body-sm font-body text-neutral-light-gray">
            <Check size={16} className="mt-0.5 shrink-0 text-accent-primary" aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <Link
        href={href}
        className={cn(
          buttonVariants.primary,
          spacing.buttonPadding,
          accessibility.focusRing,
          'mt-auto inline-flex min-h-11 items-center justify-center self-stretch text-body-md tablet:self-start'
        )}
      >
        {copy.requestCta}
        <span className="sr-only">
          {' '}
          — {item.name} {catalog ? `(${catalog.priceUsd} USD)` : ''}
        </span>
      </Link>
    </GlassCard>
  );
}

function MonthlyCard({
  item,
  copy,
  membership,
}: {
  item: PackageCopy;
  copy: AiWebsitesCopy;
  membership: PublicMembershipConfig;
}) {
  const text = COPY[copy.locale];
  const tier = membership.tiers.find((entry) => entry.id === item.id);
  const ready = Boolean(membership.clientId && tier?.planId);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const invoiceHref = planRequestHref(invoicePlanName(item.id), copy.locale);

  return (
    <GlassCard className="flex h-full flex-col p-6 tablet:p-8">
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.16em] text-accent-primary">{item.name}</p>
      <p className="mt-3 text-h3 font-heading font-bold text-neutral-white">
        ${tier?.monthlyUsd ?? ''}
        <span className="text-body-md font-body text-neutral-silver">{text.perMonth}</span>
      </p>
      <ul className="mt-5 flex flex-col gap-2">
        {item.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-body-sm font-body text-neutral-light-gray">
            <Check size={16} className="mt-0.5 shrink-0 text-accent-primary" aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">
        {ready && membership.clientId && tier?.planId ? (
          <div className="flex flex-col gap-3">
            <label className="text-label-md font-body text-neutral-light-gray" htmlFor={`membership-email-${item.id}`}>
              {text.email}
            </label>
            <input
              id={`membership-email-${item.id}`}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputVariants.base}
            />
            <PayPalScriptProvider
              options={{
                clientId: membership.clientId,
                currency: 'USD',
                intent: 'subscription',
                vault: true,
              }}
            >
              <PayPalButtons
                style={{ layout: 'vertical', label: 'subscribe' }}
                createSubscription={(_data, actions) => actions.subscription.create({ plan_id: tier.planId! })}
                onApprove={async (data) => {
                  setMessage(null);
                  const response = await fetch('/api/subscriptions/approve', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ subscriptionId: data.subscriptionID, tier: tier.id, email }),
                  });
                  setMessage(response.ok ? text.approved : text.failed);
                }}
              />
            </PayPalScriptProvider>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-body-sm font-body text-neutral-light-gray">{text.comingSoon}</p>
            <Link
              href={invoiceHref}
              className={cn(
                buttonVariants.secondary,
                spacing.buttonPadding,
                accessibility.focusRing,
                'inline-flex min-h-11 items-center justify-center text-body-sm'
              )}
            >
              {copy.requestCta}
            </Link>
          </div>
        )}
        {message && (
          <p role="status" className="mt-3 text-body-sm font-body text-neutral-light-gray">
            {message}
          </p>
        )}
      </div>
    </GlassCard>
  );
}

export default function MembershipPlans({
  items,
  copy,
  membership,
}: {
  items: PackageCopy[];
  copy: AiWebsitesCopy;
  membership: PublicMembershipConfig;
}) {
  const text = COPY[copy.locale];
  const [mode, setMode] = useState<BillingMode>('once');

  return (
    <div>
      <div role="tablist" aria-label={copy.aiHeading} className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ['once', text.payOnce],
            ['monthly', text.monthly],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              spacing.buttonPadding,
              accessibility.focusRing,
              'min-h-11 rounded-md border px-4 text-body-sm font-body font-semibold',
              mode === value
                ? 'border-accent-primary bg-accent-primary text-bg-primary'
                : 'border-neutral-titanium/40 text-neutral-light-gray'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="mt-8 grid grid-cols-1 gap-4 desktop:grid-cols-3">
        {items.map((item, index) => (
          <li key={item.id}>
            <Fade variant="up" transition={{ delay: index * 0.06 }} className="h-full">
              {mode === 'once' ? (
                <OneTimeCard item={item} copy={copy} />
              ) : (
                <MonthlyCard item={item} copy={copy} membership={membership} />
              )}
            </Fade>
          </li>
        ))}
      </ul>
    </div>
  );
}
