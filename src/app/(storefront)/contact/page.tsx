import type { Metadata } from 'next';
import Link from 'next/link';
import {
  COMPANY_CITY,
  COMPANY_DOCUMENTS,
  COMPANY_EMAIL,
  COMPANY_ENTITY,
  COMPANY_LEGAL_NAME,
  COMPANY_PHONE_DISPLAY,
  COMPANY_PHONE_TEL,
} from '@/lib/procurement/company';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import GlassCard from '@/components/animations/GlassCard';

export const metadata: Metadata = {
  title: 'Contact — Premium TechNoir',
  description: 'Contact Premium TechNoir LLC for commercial and institutional procurement quotes, purchase orders, and supply lists.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
      <h1 className="text-h1 font-heading font-bold text-neutral-white">Contact</h1>
      <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
        For a quote, purchase order, supply list, or replenishment request, use the quote form so the request is stored for our team.
      </p>
      <GlassCard className="mt-8 p-6">
        <p className="text-body-md font-body text-neutral-white">{COMPANY_LEGAL_NAME}</p>
        <p className="mt-2 text-body-sm font-body text-neutral-light-gray">{COMPANY_ENTITY}</p>
        <p className="mt-1 text-body-sm font-body text-neutral-light-gray">{COMPANY_CITY}</p>
        <p className="mt-3">
          <a href={`mailto:${COMPANY_EMAIL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
            {COMPANY_EMAIL}
          </a>
        </p>
        <p className="mt-2">
          <a href={`tel:${COMPANY_PHONE_TEL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
            {COMPANY_PHONE_DISPLAY}
          </a>
        </p>
        <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{COMPANY_DOCUMENTS}.</p>
        <div className="mt-6">
          <Link href="/quote" className={cn(buttonVariants.primary, 'inline-flex justify-center px-5 py-3 text-body-sm')}>
            Request a Quote
          </Link>
        </div>
      </GlassCard>
    </section>
  );
}
