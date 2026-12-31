import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Wrench } from 'lucide-react';
import { REPAIR_COMMON_ISSUES, REPAIR_REQUEST_HREF, REPAIR_STEPS } from '@/lib/services';
import { absoluteUrl } from '@/lib/site';
import { PRODUCT_CATEGORIES } from '@/types/product';
import { buttonVariants, cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import ParallaxLayer from '@/components/animations/ParallaxLayer';
import ScrollReveal from '@/components/animations/ScrollReveal';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'Device Repair & Diagnostics — Premium TechNoir',
  description:
    'Diagnostic-led repair for MacBooks, iMacs, iPads, iPhones, and Windows PCs. Diagnosis first, a quote for your approval, and testing before return.',
  alternates: { canonical: '/repairs' },
  openGraph: { title: 'Repair & Diagnostics — Premium TechNoir', url: '/repairs', type: 'website' },
};

const REPAIRABLE = PRODUCT_CATEGORIES.filter((category) => category !== 'Accessories');

export default function RepairsPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Services', url: absoluteUrl('/services') },
          { name: 'Repairs', url: absoluteUrl('/repairs') },
        ])}
      />

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'relative mx-auto max-w-[1440px]')}>
        <ParallaxLayer speed={-0.2} className="pointer-events-none absolute inset-x-0 -top-24 h-[120%]">
          <div aria-hidden="true" className="ml-auto h-full w-full max-w-2xl rounded-full bg-accent-primary/10 blur-[120px]" />
        </ParallaxLayer>

        <Fade variant="up" className="relative">
          <p className="text-label-sm font-body font-semibold uppercase text-accent-primary">Repair laboratory</p>
          <h1 className="mt-3 max-w-3xl text-h1 font-heading font-bold text-neutral-white">
            Repair first. Replace only when you have to.
          </h1>
          <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
            Diagnostic-led repair that finds the real fault, explains it clearly, and extends the useful life of your
            device.
          </p>
          <div className="mt-8 flex flex-col gap-3 tablet:flex-row">
            <Link
              href={REPAIR_REQUEST_HREF}
              className={cn(buttonVariants.primary, spacing.buttonPadding, 'inline-flex items-center justify-center gap-2 text-body-md')}
            >
              <Wrench size={18} aria-hidden="true" />
              Request a repair
            </Link>
            <Link
              href="/faq#repairs-support"
              className={cn(buttonVariants.secondary, spacing.buttonPadding, 'inline-flex items-center justify-center text-body-md')}
            >
              Repair FAQ
            </Link>
          </div>
          <p className="mt-4 text-body-sm font-body text-neutral-silver">
            Already approved a repair quote?{' '}
            <Link href="/pay" className="text-accent-primary underline-offset-2 hover:underline">
              Request this plan
            </Link>
            .
          </p>
        </Fade>
      </section>

      <section aria-labelledby="repair-process-heading" className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px]')}>
        <ScrollReveal>
          <h2 id="repair-process-heading" className="text-h2 font-heading font-bold text-neutral-white">How it works</h2>
        </ScrollReveal>
        <ol className="mt-10 grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">
          {REPAIR_STEPS.map((step, index) => (
            <li key={step.title}>
              <Fade variant="up" transition={{ delay: index * 0.08 }} className="h-full">
                <GlassCard className="h-full p-6">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-accent-primary/40 text-body-md font-heading font-bold text-accent-primary"
                  >
                    {index + 1}
                  </span>
                  <h3 className="mt-4 text-h5 font-heading font-semibold text-neutral-white">
                    <span className="sr-only">Step {index + 1}: </span>
                    {step.title}
                  </h3>
                  <p className="mt-2 text-body-sm font-body text-neutral-silver">{step.description}</p>
                </GlassCard>
              </Fade>
            </li>
          ))}
        </ol>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto grid max-w-[1440px] grid-cols-1 gap-10 desktop:grid-cols-2')}>
        <Fade variant="up">
          <h2 className="text-h3 font-heading font-bold text-neutral-white">Devices we work on</h2>
          <ul className="mt-6 flex flex-wrap gap-2">
            {REPAIRABLE.map((category) => (
              <li
                key={category}
                className="rounded-full border border-neutral-titanium/30 bg-bg-secondary/60 px-4 py-2 text-body-sm font-body text-neutral-light-gray"
              >
                {category}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-body-sm font-body text-neutral-silver">
            Don’t see your device? Send a request anyway — we’ll tell you honestly whether we can help.
          </p>
        </Fade>

        <Fade variant="up" transition={{ delay: 0.08 }}>
          <h2 className="text-h3 font-heading font-bold text-neutral-white">Common issues</h2>
          <ul className="mt-6 grid grid-cols-1 gap-3 tablet:grid-cols-2">
            {REPAIR_COMMON_ISSUES.map((issue) => (
              <li key={issue} className="flex items-start gap-2 text-body-md font-body text-neutral-light-gray">
                <Check size={18} className="mt-1 shrink-0 text-accent-primary" aria-hidden="true" />
                {issue}
              </li>
            ))}
          </ul>
        </Fade>
      </section>

      <section className={cn(spacing.containerPadding, 'mx-auto mb-24 max-w-[1440px]')}>
        <Fade variant="scale" className="mx-auto max-w-2xl">
          <GlassCard className="p-8 text-center tablet:p-12">
            <h2 className="text-h3 font-heading font-bold text-neutral-white">Ready when you are.</h2>
            <p className="mt-4 text-body-md font-body text-neutral-light-gray">
              Tell us your device model and what’s happening. You’ll hear back with next steps before any work begins.
            </p>
            <Link
              href={REPAIR_REQUEST_HREF}
              className={cn(buttonVariants.primary, spacing.buttonPadding, 'mt-6 inline-flex items-center justify-center text-body-md')}
            >
              Request a repair
            </Link>
          </GlassCard>
        </Fade>
      </section>
    </>
  );
}
