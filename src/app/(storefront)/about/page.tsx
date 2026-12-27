import type { Metadata } from 'next';
import Link from 'next/link';
import { Heart, Lightbulb, ShieldCheck, Users } from 'lucide-react';
import { COMPANY_CITY, COMPANY_LEGAL_NAME, PAST_PERFORMANCE_STATEMENT } from '@/lib/procurement/company';
import { buttonVariants, cardVariants, grid, spacing, cn } from '@/design';

export const metadata: Metadata = {
  title: 'About Us — Premium TechNoir',
  description:
    'Premium TechNoir LLC is a Hialeah, Florida procurement and supply chain company serving businesses, labs, clinics, and institutions, with a secondary refurbished-technology store.',
};

const VALUES = [
  { title: 'Integrity', description: 'Honest descriptions and no exaggerated claims — what we can supply is confirmed on the quote.', Icon: ShieldCheck },
  { title: 'Clarity', description: 'Written quotes, purchase orders, and delivery to the buyer’s designated address.', Icon: Lightbulb },
  { title: 'Value', description: 'Supply quoted to the specification, without public catalog prices that would not match a buyer’s request.', Icon: Heart },
  { title: 'Service', description: 'A named owner contact for quotes, purchase orders, and supply questions.', Icon: Users },
];

export default function AboutPage() {
  return (
    <>
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <h1 className="max-w-3xl text-h1 font-heading font-bold text-neutral-white">
          Procurement &amp; Supply Chain from {COMPANY_CITY}
        </h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          {COMPANY_LEGAL_NAME} provides procurement and supply chain services for businesses, labs, clinics, and institutions: drug-screening supplies, laboratory coordination through a partner lab, lab and cleanroom supplies, teaching specimens, and general supplies.
        </p>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <div className="grid grid-cols-1 gap-6 tablet:grid-cols-2">
          <div className={cardVariants.base}>
            <h2 className="text-h4 font-heading font-bold text-neutral-white">Our Mission</h2>
            <p className="mt-3 text-body-md font-body text-neutral-light-gray">
              To fulfill supply requests for businesses, labs, clinics, and institutions accurately, quote them in writing, and deliver to the buyer’s designated address.
            </p>
          </div>
          <div className={cardVariants.base}>
            <h2 className="text-h4 font-heading font-bold text-neutral-white">Our Vision</h2>
            <p className="mt-3 text-body-md font-body text-neutral-light-gray">
              To be a reliable small-business procurement partner in Miami-Dade, with refurbished technology remaining available as a secondary line.
            </p>
          </div>
        </div>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <h2 className="text-h2 font-heading font-bold text-neutral-white">What We Stand For</h2>
        <div className={cn(grid.threeCol, 'mt-10')}>
          {VALUES.map(({ title, description, Icon }) => (
            <div key={title} className={cardVariants.base}>
              <Icon size={24} className="text-accent-primary" aria-hidden="true" />
              <h3 className="mt-4 text-h5 font-heading font-semibold text-neutral-white">{title}</h3>
              <p className="mt-2 text-body-sm font-body text-neutral-silver">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <div className={cardVariants.base}>
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Past performance</h2>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">{PAST_PERFORMANCE_STATEMENT}</p>
        </div>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <div className="mx-auto max-w-2xl rounded-xl border border-neutral-titanium/20 bg-bg-secondary p-8 text-center tablet:p-12">
          <h2 className="text-h3 font-heading font-bold text-neutral-white">Looking for refurbished devices?</h2>
          <p className="mt-4 text-body-md font-body text-neutral-light-gray">
            The technology store, including graded devices, cart, and checkout, is at /technology.
          </p>
          <Link
            href="/technology"
            className={cn(buttonVariants.primary, spacing.buttonPadding, 'mt-6 inline-flex items-center justify-center text-body-md')}
          >
            Visit the technology store
          </Link>
        </div>
      </section>
    </>
  );
}
