import Link from 'next/link';
import { Headphones, Home, PackageSearch, Search } from 'lucide-react';
import { accessibility, buttonVariants, cn, spacing } from '@/design';

const LINKS = [
  { label: 'Home', href: '/', Icon: Home },
  { label: 'Shop devices', href: '/shop', Icon: PackageSearch },
  { label: 'Search inventory', href: '/search', Icon: Search },
  { label: 'Get support', href: '/support', Icon: Headphones },
];

/** Shared body for both 404 surfaces (root unmatched URLs and storefront notFound()). */
export default function NotFoundContent() {
  return (
    <section className={cn(spacing.containerPadding, 'mx-auto flex max-w-3xl flex-col items-center py-24 text-center')}>
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">Error 404</p>
      <h1 className="mt-4 text-h1 font-heading font-bold text-neutral-white">This page isn’t here.</h1>
      <p className="mt-4 max-w-xl text-body-lg font-body text-neutral-light-gray">
        The link may be outdated, or the device you’re looking for may have already found a new home. Try one of these
        instead.
      </p>

      <form role="search" action="/search" method="get" className="mt-8 flex w-full max-w-md gap-2">
        <label htmlFor="notfound-q" className="sr-only">Search devices</label>
        <input
          id="notfound-q"
          type="search"
          name="q"
          maxLength={100}
          placeholder="Search devices"
          className="min-h-11 flex-1 rounded-md border border-neutral-titanium/30 bg-bg-secondary px-4 text-body-md font-body text-neutral-white placeholder:text-neutral-silver focus:border-accent-primary focus:outline-none"
        />
        <button type="submit" className={cn(buttonVariants.primary, 'min-h-11 px-5 text-body-md')}>
          Search
        </button>
      </form>

      <ul className="mt-10 grid w-full grid-cols-2 gap-3 tablet:grid-cols-4">
        {LINKS.map(({ label, href, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className={cn(
                accessibility.focusRing,
                'flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-md border border-neutral-titanium/20 bg-bg-secondary/60 p-4 text-body-sm font-body text-neutral-light-gray transition-colors duration-300 hover:border-accent-primary/40 hover:text-accent-primary'
              )}
            >
              <Icon size={22} aria-hidden="true" className="text-accent-primary" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
