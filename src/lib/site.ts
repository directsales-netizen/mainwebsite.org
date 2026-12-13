/**
 * Canonical public origin, used for sitemap.xml, robots.txt, canonical URLs
 * and JSON-LD. Override per environment (e.g. a preview deployment) with
 * NEXT_PUBLIC_SITE_URL; never ends with a slash.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://premiumtechnoir.org').replace(/\/+$/, '');

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
