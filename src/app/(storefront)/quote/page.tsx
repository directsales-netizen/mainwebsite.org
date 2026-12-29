import type { Metadata } from 'next';
import ProcurementQuoteForm from '@/components/procurement/ProcurementQuoteForm';
import { getCustomerSession } from '@/lib/customer/getSession';
import { findCustomerAccountByEmail } from '@/lib/customer/store';
import { cn, spacing } from '@/design';

export const metadata: Metadata = {
  title: 'Request a Quote — Premium TechNoir',
  description: 'Submit a procurement quote request. No public prices. A free buyer account is optional.',
  alternates: { canonical: '/quote' },
};

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const [{ item }, session] = await Promise.all([searchParams, getCustomerSession()]);
  const account = session ? await findCustomerAccountByEmail(session.sub) : null;

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Procurement</p>
      <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">Request a quote</h1>
      <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
        Choose a supply category, or send a multi-item supply list or recurring replenishment request. We store the request and reply with a written quote. Public prices are not listed.
      </p>
      <div className="mt-8">
        <ProcurementQuoteForm
          prefillName={account?.name ?? ''}
          prefillEmail={account?.email ?? ''}
          prefillItemId={item ?? ''}
          signedIn={Boolean(account)}
        />
      </div>
    </section>
  );
}
