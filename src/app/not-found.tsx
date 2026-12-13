import type { Metadata } from 'next';
import Link from 'next/link';
import Logo from '@/components/Logo';
import NotFoundContent from '@/components/NotFoundContent';
import { accessibility, cn } from '@/design';

export const metadata: Metadata = {
  title: 'Page Not Found — Premium TechNoir',
  robots: { index: false, follow: true },
};

/**
 * Unmatched URLs render here, inside the root layout only — the storefront
 * layout (nav, cart, session lookups) isn't available, so this page carries
 * its own background and a logo link home.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-bg-primary">
      <header className="mx-auto w-full max-w-[1440px] px-4 pt-6 tablet:px-6">
        <Link href="/" aria-label="Premium TechNoir home" className={cn(accessibility.focusRing, 'inline-flex rounded-sm')}>
          <Logo variant="icon" />
        </Link>
      </header>
      <main id="main-content" className="flex flex-1 items-center">
        <NotFoundContent />
      </main>
    </div>
  );
}
