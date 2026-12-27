import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Private or per-visitor surfaces: no value in search results, and
        // crawling them only wastes crawl budget or creates thin duplicates.
        disallow: ['/admin', '/booking-admin', '/api/', '/account', '/cart', '/checkout', '/clearbloom/cart', '/clearbloom/checkout', '/login', '/register', '/search?', '/clearbloom/search?', '/book/confirmation'],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
