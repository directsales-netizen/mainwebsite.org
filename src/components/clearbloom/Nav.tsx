'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useCart } from '@/lib/cart/CartContext';

const LINKS = [
  { href: '/clearbloom', label: 'Home' },
  { href: '/clearbloom/shop', label: 'Store' },
  { href: '/clearbloom/shop?category=Plants', label: 'Plants' },
  { href: '/clearbloom/shop?category=Fish', label: 'Fish' },
  { href: '/clearbloom/shop?category=Decorations', label: 'Decorations' },
  { href: '/clearbloom/search', label: 'Search' },
];

export default function ClearBloomNav({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname();
  const { count } = useCart();
  const [open, setOpen] = useState(false);

  return (
    <header className="cb-nav">
      <div className="cb-container cb-nav-inner">
        <Link href="/clearbloom" className="cb-brand cb-focus">
          <strong>ClearBloom Aquatics</strong>
          <span>Plants, live fish, and aquarium decor</span>
        </Link>

        <nav className="cb-nav-links" aria-label="ClearBloom">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="cb-focus"
              aria-current={pathname === link.href ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
          <Link href={isAuthenticated ? '/account' : '/login?from=/clearbloom'} className="cb-focus">
            {isAuthenticated ? 'Account' : 'Log in'}
          </Link>
          <Link href="/clearbloom/cart" className="cb-cart-link cb-focus">
            Cart
            <span aria-label={`${count} items in cart`}>{count}</span>
          </Link>
        </nav>

        <button
          type="button"
          className="cb-menu-btn cb-focus"
          aria-expanded={open}
          aria-controls="cb-mobile-nav"
          onClick={() => setOpen((value) => !value)}
        >
          Menu
        </button>
      </div>
      {open && (
        <nav id="cb-mobile-nav" className="cb-container cb-mobile-panel" aria-label="ClearBloom mobile">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="cb-focus" onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <Link href={isAuthenticated ? '/account' : '/login?from=/clearbloom'} className="cb-focus" onClick={() => setOpen(false)}>
            {isAuthenticated ? 'Account' : 'Log in'}
          </Link>
          <Link href="/clearbloom/cart" className="cb-focus" onClick={() => setOpen(false)}>
            Cart ({count})
          </Link>
        </nav>
      )}
    </header>
  );
}
