/**
 * Fixed-price AI assistant and starter website packages.
 * Names and USD amounts are the invoice line items for the manual plan-request flow.
 */

export const AI_WEBSITE_PACKAGES = [
  { id: 'intro', name: 'Intro', priceUsd: 199, group: 'ai' },
  { id: 'business', name: 'Business', priceUsd: 349, group: 'ai' },
  { id: 'complete', name: 'Complete', priceUsd: 500, group: 'ai' },
  { id: 'one-page-website', name: 'One-Page Website', priceUsd: 299, group: 'website' },
  { id: 'three-page-website', name: 'Three-Page Website', priceUsd: 499, group: 'website' },
  { id: 'five-page-bilingual-website', name: 'Five-Page Bilingual Website', priceUsd: 699, group: 'website' },
  { id: 'starter-bundle', name: 'Starter Bundle', priceUsd: 498, group: 'bundle' },
  { id: 'growth-bundle', name: 'Growth Bundle', priceUsd: 848, group: 'bundle' },
  { id: 'full-bundle', name: 'Full Bundle', priceUsd: 1199, group: 'bundle' },
] as const;

export type AiWebsitePackage = (typeof AI_WEBSITE_PACKAGES)[number];
export type AiWebsitePackageName = AiWebsitePackage['name'];
export type AiWebsitePackageId = AiWebsitePackage['id'];

export const AI_WEBSITE_PLAN_NAMES = AI_WEBSITE_PACKAGES.map((pkg) => pkg.name);

export function isAiWebsitePlan(value: string): value is AiWebsitePackageName {
  return (AI_WEBSITE_PLAN_NAMES as readonly string[]).includes(value);
}

export function aiWebsitePackageByName(name: string): AiWebsitePackage | undefined {
  return AI_WEBSITE_PACKAGES.find((pkg) => pkg.name === name);
}

export function aiWebsitePackageById(id: string): AiWebsitePackage | undefined {
  return AI_WEBSITE_PACKAGES.find((pkg) => pkg.id === id);
}

/** Server-side catalog price. Client-supplied amounts are never trusted. */
export function catalogPriceUsd(plan: string): number | null {
  return aiWebsitePackageByName(plan)?.priceUsd ?? null;
}

export function formatPackagePrice(priceUsd: number, locale: 'en' | 'es' = 'en'): string {
  return priceUsd.toLocaleString(locale === 'es' ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
}

export function planRequestHref(planName: string, locale: 'en' | 'es' = 'en'): string {
  const params = new URLSearchParams({ plan: planName });
  const price = catalogPriceUsd(planName);
  if (price !== null) params.set('amount', String(price));
  if (locale === 'es') params.set('lang', 'es');
  return `/pay?${params.toString()}`;
}
