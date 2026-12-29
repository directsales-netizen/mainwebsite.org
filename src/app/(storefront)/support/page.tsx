import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarClock, Mail, Package, RotateCcw, ShieldCheck } from 'lucide-react';
import { spacing, cardVariants, grid, accessibility, cn } from '@/design';
import { FEATURED_FAQS } from '@/lib/faq';

export const metadata: Metadata = {
  title: 'Help & FAQ — Premium TechNoir',
  description: 'Answers about procurement quotes, purchase orders, delivery, and company documents at Premium TechNoir.',
};

const SUPPORT_LINKS = [
  { title: 'Delivery', description: 'Delivery timing is confirmed on the written quote.', href: '/support/shipping', Icon: Package },
  { title: 'How to Buy', description: 'Quotes, purchase orders, purchase cards, and invoices.', href: '/how-to-buy', Icon: RotateCcw },
  { title: 'Capabilities', description: 'Laboratory, clinical, cleanroom, diagnostic, and institutional supply programs.', href: '/capabilities', Icon: ShieldCheck },
  { title: 'Contact Us', description: 'Reach our team by email, phone, or AI assistant.', href: '/support/contact', Icon: Mail },
  { title: 'Book a Consultation', description: 'Request a video call, phone call, or email consultation. All times are Eastern Time.', href: '/book', Icon: CalendarClock },
];


export default function SupportPage() {
  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
      <h1 className="text-h1 font-heading font-bold text-neutral-white">Help &amp; FAQ</h1>
      <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
        Find answers below, or jump to delivery, how to buy, capabilities, or contact.
      </p>

      <div className={cn(grid.threeCol, 'mt-10')}>
        {SUPPORT_LINKS.map(({ title, description, href, Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(cardVariants.base, accessibility.focusRing, 'block transition-colors duration-300 hover:border-accent-primary/40')}
          >
            <Icon size={24} className="text-accent-primary" aria-hidden="true" />
            <h2 className="mt-4 text-h5 font-heading font-semibold text-neutral-white">{title}</h2>
            <p className="mt-2 text-body-sm font-body text-neutral-silver">{description}</p>
          </Link>
        ))}
      </div>

      <div className="mt-16 max-w-3xl">
        <h2 className="text-h3 font-heading font-bold text-neutral-white">Frequently Asked Questions</h2>
        <dl className="mt-6 flex flex-col divide-y divide-neutral-titanium/20">
          {FEATURED_FAQS.map((faq) => (
            <div key={faq.question} className="py-5">
              <dt className="text-body-md font-body font-semibold text-neutral-white">{faq.question}</dt>
              <dd className="mt-2 text-body-md font-body text-neutral-light-gray">{faq.answer}</dd>
            </div>
          ))}
        </dl>
        <Link href="/faq" className="mt-6 inline-flex min-h-6 items-center text-body-md font-body font-semibold text-accent-primary hover:underline">
          See all frequently asked questions →
        </Link>
      </div>
    </section>
  );
}
