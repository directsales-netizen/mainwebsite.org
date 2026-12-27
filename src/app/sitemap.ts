import type { MetadataRoute } from 'next';
import { COLLECTIONS } from '@/lib/collections';
import { absoluteUrl } from '@/lib/site';

type Entry = { path: string; priority: number; changeFrequency: NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']> };

/** Public, indexable pages only — account, checkout, cart, admin and API routes are excluded (see robots.ts). */
const STATIC_PAGES: Entry[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/capabilities', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/catalog', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/how-to-buy', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/quote', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.7, changeFrequency: 'yearly' },
  { path: '/technology', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/shop', priority: 0.6, changeFrequency: 'daily' },
  { path: '/collections', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/services', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/repairs', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/faq', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/support', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/support/contact', priority: 0.6, changeFrequency: 'yearly' },
  { path: '/book', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/support/shipping', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/support/returns', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/support/warranty', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/about', priority: 0.6, changeFrequency: 'yearly' },
  { path: '/sustainability', priority: 0.6, changeFrequency: 'yearly' },
  { path: '/partnerships', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/pay', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/blog', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/careers', priority: 0.3, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/returns-policy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/warranty-policy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/accessibility', priority: 0.2, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const collections: Entry[] = COLLECTIONS.map((collection) => ({
    path: `/collections/${collection.slug}`,
    priority: 0.7,
    changeFrequency: 'weekly',
  }));

  return [...STATIC_PAGES, ...collections].map(({ path, priority, changeFrequency }) => ({
    url: absoluteUrl(path),
    priority,
    changeFrequency,
  }));
}
