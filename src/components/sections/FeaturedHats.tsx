import Link from 'next/link';
import { getHatsCollection } from '@/lib/api';
import { cn, spacing } from '@/design';
import ScrollReveal from '@/components/animations/ScrollReveal';
import HatProductCard from '@/components/hats/HatProductCard';

export default async function FeaturedHats() {
  const hats = await getHatsCollection();

  return (
    <section id="collection" className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] py-24 tablet:py-28 desktop:py-32')}>
      <ScrollReveal className="flex flex-col items-start justify-between gap-6 tablet:flex-row tablet:items-end">
        <div>
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.24em] text-accent-primary">
            The Collection
          </p>
          <h2 className="mt-3 text-[clamp(2.5rem,5vw,4.5rem)] font-heading font-bold leading-none text-neutral-white">
            Three pieces. No more.
          </h2>
          <p className="mt-4 max-w-xl text-body-lg font-body leading-8 text-neutral-silver">
            Each one produced in limited numbers and never reissued. When they&apos;re gone, the design retires
            with them.
          </p>
        </div>
        <Link
          href="/shop"
          className="rounded-full border border-accent-primary/20 px-5 py-3 text-body-sm font-body font-semibold text-accent-primary transition-colors duration-300 hover:bg-accent-primary hover:text-bg-primary"
        >
          View full shop &rarr;
        </Link>
      </ScrollReveal>

      <div className="mt-12 grid gap-6 tablet:grid-cols-2 desktop:grid-cols-3 desktop:gap-8">
        {hats.map((hat) => (
          <HatProductCard key={hat.id} product={hat} />
        ))}
      </div>
    </section>
  );
}
