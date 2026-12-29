/**
 * Procurement catalog shown on /catalog. Categories are request-a-quote only:
 * no public prices, no named products or SKUs, and no implication that
 * Premium TechNoir operates a testing laboratory.
 */

export type CatalogCategoryId =
  | 'laboratory-clinical'
  | 'cleanroom-controlled'
  | 'diagnostic-screening'
  | 'commercial-institutional'
  | 'custom-sourcing';

export interface CatalogCategory {
  id: CatalogCategoryId;
  slug: string;
  title: string;
  summary: string;
}

export interface CatalogItem {
  id: string;
  categoryId: CatalogCategoryId;
  name: string;
  summary: string;
  specs: string[];
  unit: string;
  delivery: string;
}

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    id: 'laboratory-clinical',
    slug: 'laboratory-clinical',
    title: 'Laboratory & Clinical Consumables',
    summary: 'Laboratory and clinical consumables quoted to the buyer’s written specification.',
  },
  {
    id: 'cleanroom-controlled',
    slug: 'cleanroom-controlled',
    title: 'Cleanroom & Controlled-Environment Supplies',
    summary: 'Cleanroom and controlled-environment supplies quoted to size, pack, and delivery requirements.',
  },
  {
    id: 'diagnostic-screening',
    slug: 'diagnostic-screening',
    title: 'Diagnostic & Screening Supplies',
    summary: 'Diagnostic and screening supplies quoted to the buyer’s written specification. Premium TechNoir does not operate a testing laboratory.',
  },
  {
    id: 'commercial-institutional',
    slug: 'commercial-institutional',
    title: 'Commercial & Institutional Operations Supplies',
    summary: 'Operations supplies for businesses, facilities, schools, clinics, and institutions.',
  },
  {
    id: 'custom-sourcing',
    slug: 'custom-sourcing',
    title: 'Custom Multi-Item Sourcing',
    summary: 'Multi-item supply lists and recurring replenishment quoted as one request.',
  },
];

const DELIVERY = 'Ships directly to the buyer’s designated delivery address after the quote is accepted and a purchase order is issued.';

export const CATALOG_ITEMS: CatalogItem[] = CATALOG_CATEGORIES.map((category) => ({
  id: category.id,
  categoryId: category.id,
  name: category.title,
  summary: category.summary,
  specs: ['Buyer provides the specification or supply list, quantity, delivery location, and needed-by date'],
  unit: 'Quoted per request',
  delivery: DELIVERY,
}));

export function getCatalogItem(id: string): CatalogItem | undefined {
  return CATALOG_ITEMS.find((item) => item.id === id);
}

export function itemsForCategory(categoryId: CatalogCategoryId): CatalogItem[] {
  return CATALOG_ITEMS.filter((item) => item.categoryId === categoryId);
}
