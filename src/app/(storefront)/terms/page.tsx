import type { Metadata } from 'next';
import { spacing, cn } from '@/design';

export const metadata: Metadata = {
  title: 'Terms of Service — Premium TechNoir',
  description: 'Terms for using the Premium TechNoir procurement website and requesting quotes.',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-h4 font-heading font-bold text-neutral-white">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-body-md font-body text-neutral-light-gray">{children}</div>
    </section>
  );
}

export default function TermsOfServicePage() {
  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
      <h1 className="text-h1 font-heading font-bold text-neutral-white">Terms of Service</h1>
      <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
        These terms govern use of the Premium TechNoir website and procurement quote requests.
      </p>

      <Section title="Quotes">
        <p>
          Catalog listings are request-a-quote only. A written quote states price, availability, delivery, and payment timing for that request.
        </p>
      </Section>

      <Section title="Orders and payment">
        <p>
          After a quote is accepted, buyers may use a purchase order, invoice, or an approved purchase-card payment up to $15,000. Payment timing follows the written quote.
        </p>
      </Section>

      <Section title="Delivery">
        <p>Delivery destination and timing are confirmed on the written quote and go to the buyer’s designated address.</p>
      </Section>
    </section>
  );
}
