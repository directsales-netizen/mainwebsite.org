import type { Metadata } from 'next';
import Link from 'next/link';
import Hero from '@/components/sections/Hero';
import TrustTicker from '@/components/sections/TrustTicker';
import ServicesOverview from '@/components/sections/ServicesOverview';
import WhyChoose from '@/components/sections/WhyChoose';
import FeaturedProducts from '@/components/sections/FeaturedProducts';
import NewsletterSignup from '@/components/sections/NewsletterSignup';
import { getSiteContent } from '@/lib/admin/content';
import { buttonVariants, cn, spacing } from '@/design';

export const metadata: Metadata = {
  title: 'Technology Store — Premium TechNoir',
  description:
    'Shop professionally tested, responsibly sourced refurbished MacBooks, iPhones, iPads, and more — backed by honest grading and a 30-day warranty.',
  alternates: { canonical: '/technology' },
};

export default async function TechnologyPage() {
  const content = await getSiteContent();

  return (
    <div className="relative isolate overflow-hidden">
      <div className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] pt-8')}>
        <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Secondary line</p>
        <p className="mt-2 max-w-2xl text-body-md font-body text-neutral-light-gray">
          Refurbished devices, repairs, cart, and checkout live here. Procurement and supply chain services are on the{' '}
          <Link href="/" className="font-semibold text-accent-primary hover:underline">
            homepage
          </Link>
          .
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/shop" className={cn(buttonVariants.primary, 'inline-flex px-5 py-3 text-body-sm')}>
            Shop all devices
          </Link>
          <Link href="/cart" className={cn(buttonVariants.ghost, 'inline-flex px-5 py-3 text-body-sm')}>
            View cart
          </Link>
        </div>
      </div>
      <Hero
        headline={content.heroHeadline}
        subheadline={content.heroSubheadline}
        ctaLabel={content.heroCtaLabel}
        promoBannerEnabled={content.promoBannerEnabled}
        promoBannerText={content.promoBannerText}
      />
      <TrustTicker />
      <FeaturedProducts />
      <ServicesOverview />
      <WhyChoose />
      <NewsletterSignup />
    </div>
  );
}
