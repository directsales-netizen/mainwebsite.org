import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { FAQ_CATEGORIES, faqJsonLd } from '@/lib/faq';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions — Premium TechNoir',
  description:
    'Answers about commercial and institutional procurement quotes, purchase orders, purchase cards, supply lists, and company documents at Premium TechNoir.',
  alternates: { canonical: '/faq' },
  openGraph: { title: 'FAQ — Premium TechNoir', url: '/faq', type: 'website' },
};

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqJsonLd()} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Support', url: absoluteUrl('/support') },
          { name: 'FAQ', url: absoluteUrl('/faq') },
        ])}
      />

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <Fade variant="up">
          <nav aria-label="Breadcrumb" className="text-body-sm font-body text-neutral-silver">
            <ol className="flex flex-wrap items-center gap-2">
              <li><Link href="/" className="hover:text-accent-primary">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/support" className="hover:text-accent-primary">Support</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-neutral-light-gray">FAQ</li>
            </ol>
          </nav>
          <h1 className="mt-4 text-h1 font-heading font-bold text-neutral-white">Frequently Asked Questions</h1>
          <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
            Straight answers about procurement quotes, purchase orders, supply lists, and company documents.
          </p>
        </Fade>

        <div className="mt-12 grid grid-cols-1 gap-12 desktop:grid-cols-[240px_1fr]">
          <nav aria-label="FAQ topics" className="desktop:sticky desktop:top-28 desktop:self-start">
            <ul className="flex flex-wrap gap-2 desktop:flex-col">
              {FAQ_CATEGORIES.map((category) => (
                <li key={category.id}>
                  <a
                    href={`#${category.id}`}
                    className={cn(
                      accessibility.focusRing,
                      'inline-flex min-h-10 items-center rounded-md border border-neutral-titanium/20 px-3 text-body-sm font-body text-neutral-light-gray transition-colors duration-300 hover:border-accent-primary/40 hover:text-accent-primary'
                    )}
                  >
                    {category.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-14">
            {FAQ_CATEGORIES.map((category) => (
              <Fade key={category.id} variant="up">
                <section id={category.id} aria-labelledby={`${category.id}-heading`} className="scroll-mt-28">
                  <h2 id={`${category.id}-heading`} className="text-h3 font-heading font-bold text-neutral-white">
                    {category.title}
                  </h2>
                  <div className="mt-4 flex flex-col divide-y divide-neutral-titanium/20 border-y border-neutral-titanium/20">
                    {category.items.map((item) => (
                      <details key={item.question} className="group py-1">
                        <summary
                          className={cn(
                            accessibility.focusRing,
                            'flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 text-body-md font-body font-semibold text-neutral-white [&::-webkit-details-marker]:hidden'
                          )}
                        >
                          {item.question}
                          <ChevronDown
                            size={20}
                            aria-hidden="true"
                            className="shrink-0 text-accent-primary transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none"
                          />
                        </summary>
                        <div className="pb-5 pr-8">
                          <p className="text-body-md font-body text-neutral-light-gray">{item.answer}</p>
                          {item.link && (
                            <Link href={item.link.href} className="mt-3 inline-flex min-h-6 items-center text-body-sm font-body font-semibold text-accent-primary hover:underline">
                              {item.link.label} →
                            </Link>
                          )}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section className={cn(spacing.containerPadding, 'mx-auto mb-24 max-w-[1440px]')}>
        <Fade variant="scale" className="mx-auto max-w-2xl">
          <GlassCard className="p-8 text-center tablet:p-12">
            <h2 className="text-h3 font-heading font-bold text-neutral-white">Still have a question?</h2>
            <p className="mt-4 text-body-md font-body text-neutral-light-gray">
              Our team is happy to help by email, phone, or the AI assistant in the corner of every page.
            </p>
            <Link
              href="/support/contact"
              className={cn(buttonVariants.primary, spacing.buttonPadding, 'mt-6 inline-flex items-center justify-center text-body-md')}
            >
              Contact Support
            </Link>
          </GlassCard>
        </Fade>
      </section>
    </>
  );
}
