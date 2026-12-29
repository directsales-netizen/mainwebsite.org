import type { Metadata } from 'next';
import Link from 'next/link';
import { Heart, Lightbulb, ShieldCheck, Users } from 'lucide-react';
import {
  COMPANY_CITY,
  COMPANY_DOCUMENTS,
  COMPANY_EMAIL,
  COMPANY_ENTITY,
  COMPANY_LEGAL_NAME,
  COMPANY_PHONE_DISPLAY,
  PAST_PERFORMANCE_STATEMENT,
  SUPPLY_CATEGORIES,
} from '@/lib/procurement/company';
import { buttonVariants, cardVariants, grid, spacing, cn } from '@/design';

export const metadata: Metadata = {
  title: 'About Us — Premium TechNoir',
  description:
    'Premium TechNoir LLC is a Florida commercial and institutional procurement and supply partner based in Hialeah.',
};

const VALUES = [
  { title: 'Integrity', description: 'Honest descriptions and no exaggerated claims. What we can supply is confirmed on the quote.', Icon: ShieldCheck },
  { title: 'Clarity', description: 'Written quotes, purchase orders, and delivery to the buyer’s designated address.', Icon: Lightbulb },
  { title: 'Value', description: 'Supply quoted to the specification, without public catalog prices.', Icon: Heart },
  { title: 'Service', description: 'A procurement contact for quotes, purchase orders, supply lists, and replenishment.', Icon: Users },
];

export default function AboutPage() {
  return (
    <>
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <h1 className="max-w-3xl text-h1 font-heading font-bold text-neutral-white">
          Commercial &amp; institutional procurement from {COMPANY_CITY}
        </h1>
        <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
          {COMPANY_LEGAL_NAME} is a multi-category procurement and supply partner for businesses, labs, clinics, facilities, schools, and public agencies.
        </p>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <div className="grid grid-cols-1 gap-6 tablet:grid-cols-2">
          <div className={cardVariants.base}>
            <h2 className="text-h4 font-heading font-bold text-neutral-white">Our Mission</h2>
            <p className="mt-3 text-body-md font-body text-neutral-light-gray">
              To quote and fulfill supply requests accurately, in writing, and deliver to the buyer’s designated address.
            </p>
          </div>
          <div className={cardVariants.base}>
            <h2 className="text-h4 font-heading font-bold text-neutral-white">Our Vision</h2>
            <p className="mt-3 text-body-md font-body text-neutral-light-gray">
              To be a reliable procurement partner for laboratory, clinical, cleanroom, diagnostic, and institutional supply programs.
            </p>
          </div>
        </div>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <h2 className="text-h2 font-heading font-bold text-neutral-white">Supply categories</h2>
        <div className={cn(grid.threeCol, 'mt-10')}>
          {SUPPLY_CATEGORIES.map((category) => (
            <div key={category.title} className={cardVariants.base}>
              <h3 className="text-h5 font-heading font-semibold text-neutral-white">{category.title}</h3>
              <p className="mt-2 text-body-sm font-body text-neutral-silver">{category.summary}</p>
            </div>
          ))}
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
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Company information</h2>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">
            {COMPANY_LEGAL_NAME}, {COMPANY_ENTITY}, {COMPANY_CITY}. {COMPANY_DOCUMENTS}. Contact {COMPANY_EMAIL} or {COMPANY_PHONE_DISPLAY}.
          </p>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">{PAST_PERFORMANCE_STATEMENT}</p>
          <Link href="/quote" className={cn(buttonVariants.primary, spacing.buttonPadding, 'mt-6 inline-flex items-center justify-center text-body-md')}>
            Request a Quote
          </Link>
        </div>
      </section>
    </>
  );
}
