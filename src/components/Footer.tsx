import Link from 'next/link';
import Logo from '@/components/Logo';
import { accessibility, cn } from '@/design';
import Fade from '@/components/animations/Fade';

const FOOTER_COLUMNS = [
  {
    heading: 'Procurement & supply chain',
    links: [
      { label: 'Capabilities', href: '/capabilities' },
      { label: 'Catalog', href: '/catalog' },
      { label: 'How to Buy', href: '/how-to-buy' },
      { label: 'Request a Quote', href: '/quote' },
      { label: 'Pay a Quote', href: '/pay' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    heading: 'Technology',
    links: [
      { label: 'Technology store', href: '/technology' },
      { label: 'Shop devices', href: '/shop' },
      { label: 'Repairs', href: '/repairs' },
      { label: 'Shipping Info', href: '/support/shipping' },
      { label: 'Returns', href: '/support/returns' },
      { label: 'Warranty', href: '/support/warranty' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About Us', href: '/about' },
      { label: 'Help Center', href: '/support' },
      { label: 'FAQ', href: '/faq' },
      { label: 'Book a Consultation', href: '/book' },
      { label: 'Sustainability', href: '/sustainability' },
      { label: 'Blog', href: '/blog' },
    ],
  },
];

const LEGAL_LINKS = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
  { label: 'Return Policy', href: '/returns-policy' },
  { label: 'Warranty Policy', href: '/warranty-policy' },
  { label: 'Accessibility Statement', href: '/accessibility' },
  { label: 'Admin Login', href: '/admin/login' },
];

export default function Footer() {
  return (
    <footer className="border-t border-neutral-titanium/20 bg-bg-secondary">
      <div className="mx-auto max-w-[1440px] px-6 py-16 tablet:px-8 desktop:px-12">
        <Fade variant="up" amount={0.1} className="grid grid-cols-1 gap-10 tablet:grid-cols-2 desktop:grid-cols-4">
          <div>
            <Link href="/" className={cn(accessibility.focusRing, 'inline-flex min-h-6 items-center rounded-sm')}>
              <Logo variant="lockup" />
            </Link>
            <p className="mt-3 max-w-xs text-body-sm font-body text-neutral-light-gray">
              Procurement and supply chain services from Hialeah, Florida for businesses, labs, clinics, and institutions. Refurbished technology remains available in the technology store.
            </p>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <p className="text-label-md font-body font-semibold text-neutral-white">{column.heading}</p>
              <ul className="mt-4 flex flex-col gap-[5px]">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={cn('inline-flex min-h-6 items-center text-body-sm font-body text-neutral-light-gray transition-colors duration-300 hover:text-accent-primary', accessibility.focusRing, 'rounded-sm')}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Fade>

        <div className="mt-12 flex flex-col gap-4 border-t border-neutral-titanium/20 pt-6 text-body-xs font-body text-neutral-light-gray tablet:flex-row tablet:items-center tablet:justify-between">
          <p>&copy; {new Date().getFullYear()} Premium TechNoir LLC. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn('inline-flex min-h-6 items-center hover:text-accent-primary', accessibility.focusRing, 'rounded-sm')}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
