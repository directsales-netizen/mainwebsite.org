/**
 * Procurement catalog shown on /catalog. Items are request-a-quote only:
 * no public prices, no authorized-reseller claims, and no implication that
 * Premium TechNoir operates a testing laboratory.
 */

export type CatalogCategoryId =
  | 'laboratory-diagnostic'
  | 'safety-deployment'
  | 'industrial-mro'
  | 'municipal-agency'
  | 'commercial-equipment';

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
    id: 'laboratory-diagnostic',
    slug: 'laboratory-diagnostic',
    title: 'Laboratory & Diagnostic Supplies',
    summary: 'Drug-screening supplies, partner-lab screening coordination, cleanroom consumables, and teaching specimens.',
  },
  {
    id: 'safety-deployment',
    slug: 'safety-deployment',
    title: 'Safety, Tactical & Deployment Equipment',
    summary: 'Safety gear and deployment equipment quoted to the buyer’s written specification.',
  },
  {
    id: 'industrial-mro',
    slug: 'industrial-mro',
    title: 'Industrial, MRO & Facility Supplies',
    summary: 'Maintenance, repair, operations, and facility supplies sourced to the request.',
  },
  {
    id: 'municipal-agency',
    slug: 'municipal-agency',
    title: 'Municipal & Agency Supply Programs',
    summary: 'Quote, purchase-order, and replenishment support for public agencies and institutions.',
  },
  {
    id: 'commercial-equipment',
    slug: 'commercial-equipment',
    title: 'Commercial Equipment Sourcing',
    summary: 'Commercial equipment and multi-item supply lists quoted for businesses and organizations.',
  },
];

const DELIVERY = 'Ships directly to the buyer’s designated delivery address after the quote is accepted and a purchase order is issued.';

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    id: 'cup-14-panel',
    categoryId: 'laboratory-diagnostic',
    name: '14-panel integrated urine drug test cup',
    summary:
      'Integrated collection cup for the 14-panel configuration commonly requested by institutional buyers, with adulteration checks and a temperature strip.',
    specs: [
      'Panels: AMP, BZO, BUP, COC, ETG, FEN, K2, MDMA, MTD, mAMP/MET, MOR/OPI, OXY, THC, TRA',
      'Adulteration checks: creatinine (CR), specific gravity (SG), and pH',
      'Integrated temperature strip',
      'Tamper-evident collection cup',
    ],
    unit: 'Each cup, quoted by quantity',
    delivery: DELIVERY,
  },
  {
    id: 'screening-supplies-other',
    categoryId: 'laboratory-diagnostic',
    name: 'Additional drug screening supplies',
    summary: 'Single-panel strips and related collection supplies, quoted to the buyer’s written specification.',
    specs: ['Item, panel list, and pack size confirmed on the quote', 'No public catalog price'],
    unit: 'Quoted by pack or each',
    delivery: DELIVERY,
  },
  {
    id: 'lab-screening-coordination',
    categoryId: 'laboratory-diagnostic',
    name: 'Drug and alcohol screening coordination',
    summary:
      'Coordination of 14-panel urine screening and confirmatory testing through a partner laboratory. Premium TechNoir does not operate the laboratory and does not report results as a testing lab.',
    specs: [
      'Screening and confirmation performed by a partner laboratory',
      'Scope, specimen type, and reporting requirements confirmed on the quote',
    ],
    unit: 'Quoted per program or solicitation',
    delivery: 'Service coordination; specimen logistics are confirmed on the quote.',
  },
  {
    id: 'tx1013-alphawipe',
    categoryId: 'laboratory-diagnostic',
    name: '12 x 12 polyester cleanroom wipes',
    summary:
      'Highly absorbent polyester cleanroom wipes, 12 x 12 inches. Pack count and lead time are confirmed on the quote. Premium TechNoir does not claim authorized-reseller or distributor status for any manufacturer.',
    specs: [
      'Requested configuration: 12 x 12 inch polyester cleanroom wipes',
      'Pack count confirmed on the quote',
      'Substitution only if the buyer’s solicitation allows it',
    ],
    unit: 'Quoted by bag or case',
    delivery: DELIVERY,
  },
  {
    id: 'cleanroom-wipes-similar',
    categoryId: 'laboratory-diagnostic',
    name: 'Other lab and cleanroom wipes',
    summary: 'Polyester or other specified wipes quoted to size, absorbency, and pack count.',
    specs: ['Size, material, and pack count taken from the buyer’s specification'],
    unit: 'Quoted by bag or case',
    delivery: DELIVERY,
  },
  {
    id: 'specimen-mouse',
    categoryId: 'laboratory-diagnostic',
    name: 'Preserved mice for teaching',
    summary:
      'Preserved mouse specimens for classroom dissection or demonstration. Preservation type and pack are confirmed on the quote. Premium TechNoir does not claim a manufacturer or distributor authorization.',
    specs: ['Plain or formalin-preserved mice, as specified by the buyer', 'Pail or other pack confirmed on the quote'],
    unit: 'Quoted by pail or each',
    delivery: DELIVERY,
  },
  {
    id: 'specimen-dogfish',
    categoryId: 'laboratory-diagnostic',
    name: 'Preserved dogfish sharks',
    summary: 'Formalin-preserved dogfish sharks for teaching, typically 27 inches or longer when that size is specified.',
    specs: ['Preservation: formalin, unless the buyer specifies otherwise', 'Length confirmed on the quote'],
    unit: 'Quoted by each',
    delivery: DELIVERY,
  },
  {
    id: 'specimen-skate',
    categoryId: 'laboratory-diagnostic',
    name: 'Preserved skates',
    summary: 'Skates preserved in formalin for teaching, quoted to the buyer’s size and pack requirements.',
    specs: ['Preservation: formalin, unless the buyer specifies otherwise', 'Size and pack confirmed on the quote'],
    unit: 'Quoted by each',
    delivery: DELIVERY,
  },
  {
    id: 'safety-deployment-request',
    categoryId: 'safety-deployment',
    name: 'Safety, tactical, and deployment equipment',
    summary: 'Safety and deployment equipment quoted to the buyer’s written specification. Availability is confirmed on the quote.',
    specs: ['Buyer provides item description, quantity, delivery location, and needed-by date'],
    unit: 'Quoted per request',
    delivery: DELIVERY,
  },
  {
    id: 'industrial-mro-request',
    categoryId: 'industrial-mro',
    name: 'Industrial, MRO, and facility supplies',
    summary: 'Maintenance, repair, operations, and facility supplies sourced to the request.',
    specs: ['Buyer provides item description, quantity, delivery location, and needed-by date'],
    unit: 'Quoted per request',
    delivery: DELIVERY,
  },
  {
    id: 'municipal-agency-request',
    categoryId: 'municipal-agency',
    name: 'Municipal and agency supply program',
    summary: 'Quote and replenishment support for agency and institutional supply programs.',
    specs: ['Buyer provides the supply list, quantities, delivery location, and order frequency'],
    unit: 'Quoted per program or request',
    delivery: DELIVERY,
  },
  {
    id: 'commercial-equipment-request',
    categoryId: 'commercial-equipment',
    name: 'Commercial equipment sourcing',
    summary: 'Commercial equipment and multi-item supply lists quoted for businesses and organizations.',
    specs: ['Buyer provides item description, quantity, delivery location, and needed-by date'],
    unit: 'Quoted per request',
    delivery: DELIVERY,
  },
];

export function getCatalogItem(id: string): CatalogItem | undefined {
  return CATALOG_ITEMS.find((item) => item.id === id);
}

export function itemsForCategory(categoryId: CatalogCategoryId): CatalogItem[] {
  return CATALOG_ITEMS.filter((item) => item.categoryId === categoryId);
}
