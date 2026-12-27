/**
 * Procurement catalog shown on /catalog. Items are request-a-quote only:
 * no public prices, no authorized-reseller claims, and no implication that
 * Premium TechNoir operates a testing laboratory.
 */

export type CatalogCategoryId =
  | 'drug-screening'
  | 'lab-screening'
  | 'lab-supplies'
  | 'specimens'
  | 'general-supplies';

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
    id: 'drug-screening',
    slug: 'drug-screening',
    title: 'Drug screening supplies',
    summary: 'Integrated urine cups and related screening supplies for clinics, labs, workplaces, and institutions.',
  },
  {
    id: 'lab-screening',
    slug: 'lab-screening',
    title: 'Lab screening through a partner lab',
    summary: 'Coordination of laboratory screening and confirmation. Premium TechNoir is not the testing laboratory.',
  },
  {
    id: 'lab-supplies',
    slug: 'lab-supplies',
    title: 'Lab and cleanroom supplies',
    summary: 'Cleanroom wipes and related laboratory consumables, quoted to the buyer’s specification.',
  },
  {
    id: 'specimens',
    slug: 'specimens',
    title: 'Teaching specimens',
    summary: 'Preserved biological specimens for classroom and laboratory instruction.',
  },
  {
    id: 'general-supplies',
    slug: 'general-supplies',
    title: 'General supplies',
    summary: 'Other equipment and supplies sourced to a written specification or solicitation.',
  },
];

const DELIVERY = 'Ships directly to the buyer’s designated delivery address after the quote is accepted and a purchase order is issued.';

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    id: 'cup-14-panel',
    categoryId: 'drug-screening',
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
    categoryId: 'drug-screening',
    name: 'Additional drug screening supplies',
    summary: 'Single-panel strips and related collection supplies, quoted to the buyer’s written specification.',
    specs: ['Item, panel list, and pack size confirmed on the quote', 'No public catalog price'],
    unit: 'Quoted by pack or each',
    delivery: DELIVERY,
  },
  {
    id: 'lab-screening-coordination',
    categoryId: 'lab-screening',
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
    categoryId: 'lab-supplies',
    name: 'TX1013 AlphaWipe 12 x 12 polyester cleanroom wipes',
    summary:
      'Highly absorbent polyester cleanroom wipes, 12 x 12 inches. Brand-name fulfillment, pack count, and lead time are confirmed on the quote. Premium TechNoir does not claim authorized-reseller or distributor status for Texwipe or any other manufacturer.',
    specs: [
      'Requested configuration: TX1013 AlphaWipe, 12 x 12 inches',
      'Typical pack: 75 wipes per bag, 10 bags per case — confirmed on the quote',
      'Substitution only if the buyer’s solicitation allows it',
    ],
    unit: 'Quoted by bag or case',
    delivery: DELIVERY,
  },
  {
    id: 'cleanroom-wipes-similar',
    categoryId: 'lab-supplies',
    name: 'Other lab and cleanroom wipes',
    summary: 'Polyester or other specified wipes quoted to size, absorbency, and pack count.',
    specs: ['Size, material, and pack count taken from the buyer’s specification'],
    unit: 'Quoted by bag or case',
    delivery: DELIVERY,
  },
  {
    id: 'specimen-mouse',
    categoryId: 'specimens',
    name: 'Preserved mice for teaching',
    summary:
      'Preserved mouse specimens for classroom dissection or demonstration. Preservation type and pack are confirmed on the quote. Premium TechNoir does not claim a manufacturer or distributor authorization.',
    specs: ['Plain or formalin-preserved mice, as specified by the buyer', 'Pail or other pack confirmed on the quote'],
    unit: 'Quoted by pail or each',
    delivery: DELIVERY,
  },
  {
    id: 'specimen-dogfish',
    categoryId: 'specimens',
    name: 'Preserved dogfish sharks',
    summary: 'Formalin-preserved dogfish sharks for teaching, typically 27 inches or longer when that size is specified.',
    specs: ['Preservation: formalin, unless the buyer specifies otherwise', 'Length confirmed on the quote'],
    unit: 'Quoted by each',
    delivery: DELIVERY,
  },
  {
    id: 'specimen-skate',
    categoryId: 'specimens',
    name: 'Preserved skates',
    summary: 'Skates preserved in formalin for teaching, quoted to the buyer’s size and pack requirements.',
    specs: ['Preservation: formalin, unless the buyer specifies otherwise', 'Size and pack confirmed on the quote'],
    unit: 'Quoted by each',
    delivery: DELIVERY,
  },
  {
    id: 'general-supplies-request',
    categoryId: 'general-supplies',
    name: 'General supplies and equipment',
    summary:
      'Equipment and supplies sourced to a written specification, including items named in a solicitation. Availability is confirmed on the quote; nothing here is a stocked retail listing.',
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
