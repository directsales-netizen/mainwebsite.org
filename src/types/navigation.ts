export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: 'Shop', href: '/shop' },
  { label: 'Services', href: '/services' },
  { label: 'Repairs', href: '/repairs' },
  { label: 'About', href: '/about' },
  { label: 'Support', href: '/support' },
  { label: 'Book', href: '/book' },
];
