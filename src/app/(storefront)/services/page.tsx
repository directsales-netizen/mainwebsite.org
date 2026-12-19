import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Building2, Check, Headphones, Laptop, Recycle, ShieldCheck, Wrench, type LucideIcon } from 'lucide-react';
import { SERVICE_OFFERINGS, type ServiceOffering } from '@/lib/services';
import { absoluteUrl } from '@/lib/site';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import ParallaxLayer from '@/components/animations/ParallaxLayer';
import ScrollReveal from '@/components/animations/ScrollReveal';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = {
  title: 'Services — Premium TechNoir',
  description:
    'Refurbished devices, repair and diagnostics, technical support, business solutions, and warranty coverage from Premium TechNoir.',
  alternates: { canonical: '/services' },
  openGraph: { title: 'Services — Premium TechNoir', url: '/services', type: 'website' },
};

const ICONS: Record<ServiceOffering['icon'], LucideIcon> = {
  devices: Laptop,
  repair: Wrench,
  support: Headphones,
  business: Building2,
  warranty: ShieldCheck,
  sustainability: Recycle,
};

export default function ServicesPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', url: absoluteUrl('/') },
          { name: 'Services', url: absoluteUrl('/services') },
        ])}
      />

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'relative mx-auto max-w-[1440px]')}>
        <ParallaxLayer speed={-0.2} className="pointer-events-none absolute inset-x-0 -top-24 h-[120%]">
          <div aria-hidden="true" className="mx-auto h-full w-full max-w-3xl rounded-full bg-accent-primary/10 blur-[120px]" />
        </ParallaxLayer>

        <Fade variant="up" className="relative">
          <p className="text-label-sm font-body font-semibold uppercase text-accent-primary">Services</p>
          <h1 className="mt-3 max-w-3xl text-h1 font-heading font-bold text-neutral-white">
            Everything your technology needs, in one place.
          </h1>
          <p className="mt-4 max-w-2xl text-body-lg font-body text-neutral-light-gray">
            From finding the right refurbished device to repairing the one you already own, every service is built
            on professional testing, honest communication, and real support.
          </p>
        </Fade>
      </section>

      <section aria-label="Our services" className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px]')}>
        <ul className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          {SERVICE_OFFERINGS.map((service, index) => {
            const Icon = ICONS[service.icon];
            return (
              <li key={service.id} id={service.id} className="scroll-mt-28">
                <Fade variant="up" transition={{ delay: (index % 3) * 0.08 }} className="h-full">
                  <GlassCard className="flex h-full flex-col p-6 tablet:p-8">
                    <Icon size={28} className="text-accent-primary" aria-hidden="true" />
                    <h2 className="mt-5 text-h4 font-heading font-bold text-neutral-white">{service.title}</h2>
                    <p className="mt-3 text-body-md font-body text-neutral-light-gray">{service.summary}</p>
                    <ul className="mt-5 flex flex-col gap-2">
                      {service.points.map((point) => (
                        <li key={point} className="flex items-start gap-2 text-body-sm font-body text-neutral-silver">
                          <Check size={16} className="mt-0.5 shrink-0 text-accent-primary" aria-hidden="true" />
                          {point}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={service.href}
                      className={cn(
                        accessibility.focusRing,
                        'group mt-auto inline-flex min-h-10 items-center gap-1.5 self-start rounded-sm pt-6 text-body-md font-body font-semibold text-accent-primary'
                      )}
                    >
                      {service.cta}
                      <span className="sr-only"> — {service.title}</span>
                      <ArrowUpRight
                        size={18}
                        aria-hidden="true"
                        className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                      />
                    </Link>
                  </GlassCard>
                </Fade>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="pay-quote-heading" className={cn(spacing.containerPadding, 'mx-auto mt-16 max-w-[1440px]')}>
        <ScrollReveal>
          <GlassCard className="flex flex-col gap-4 p-8 tablet:flex-row tablet:items-center tablet:justify-between tablet:p-10">
            <div className="max-w-2xl">
              <h2 id="pay-quote-heading" className="text-h3 font-heading font-bold text-neutral-white">
                Pay an approved quote
              </h2>
              <p className="mt-3 text-body-md font-body text-neutral-light-gray">
                Custom, government, and business work is priced per agreement. When your quote is approved, pay it here.
                Listed device prices stay exactly as they are in the shop.
              </p>
            </div>
            <Link
              href="/pay"
              className={cn(buttonVariants.primary, spacing.buttonPadding, 'inline-flex shrink-0 items-center justify-center text-body-md')}
            >
              Pay a quote
            </Link>
          </GlassCard>
        </ScrollReveal>
      </section>

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <ScrollReveal className="mx-auto max-w-2xl">
          <GlassCard className="p-8 text-center tablet:p-12">
            <h2 className="text-h3 font-heading font-bold text-neutral-white">Not sure where to start?</h2>
            <p className="mt-4 text-body-md font-body text-neutral-light-gray">
              Tell us what you need and we’ll point you to the right device, repair, or solution.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 tablet:flex-row">
              <Link
                href="/support/contact"
                className={cn(buttonVariants.primary, spacing.buttonPadding, 'inline-flex items-center justify-center text-body-md')}
              >
                Contact Us
              </Link>
              <Link
                href="/faq"
                className={cn(buttonVariants.secondary, spacing.buttonPadding, 'inline-flex items-center justify-center text-body-md')}
              >
                Read the FAQ
              </Link>
            </div>
          </GlassCard>
        </ScrollReveal>
      </section>
    </>
  );
}
