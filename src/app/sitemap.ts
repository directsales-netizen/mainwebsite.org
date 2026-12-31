import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

type Entry = { path: string; priority: number; changeFrequency: NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']> };

/** Public, indexable pages only. Legacy retail routes redirect and are omitted. */
const STATIC_PAGES: Entry[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/capabilities', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/catalog', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/how-to-buy', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/quote', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.7, changeFrequency: 'yearly' },
  { path: '/faq', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/support', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/support/contact', priority: 0.6, changeFrequency: 'yearly' },
  { path: '/book', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/support/shipping', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/about', priority: 0.6, changeFrequency: 'yearly' },
  { path: '/services/ai-websites', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/es/services/ai-websites', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/pay', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/accessibility', priority: 0.2, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return STATIC_PAGES.map(({ path, priority, changeFrequency }) => ({
    url: absoluteUrl(path),
    priority,
    changeFrequency,
  }));
}
