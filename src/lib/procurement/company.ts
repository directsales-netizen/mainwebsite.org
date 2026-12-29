/** Public company facts that are safe to show. Unverified registrations stay off the site. */

export const COMPANY_LEGAL_NAME = 'Premium TechNoir LLC';
export const COMPANY_ENTITY = 'Florida limited liability company';
export const COMPANY_CITY = 'Hialeah, FL 33012';
export const COMPANY_EMAIL = 'directsales@premiumtechnoir.org';
export const COMPANY_PHONE_DISPLAY = '(786) 984-2420';
export const COMPANY_PHONE_TEL = '+17869842420';
export const COMPANY_DOCUMENTS = 'W-9 and Capability Statement available on request';

/** Owner-verified credentials only. Do not add pending registrations here. */
export const COMPANY_CREDENTIALS = [
  'Florida Registered LLC',
  'Small Business',
  'Miami-Dade County Registered Supplier',
  'HIPAA & Bloodborne Pathogens Certified',
  'Certified Medical Courier / Carrier',
  'W-9 & Capability Statement Ready',
] as const;

export const COMPANY_POSITIONING =
  'Premium TechNoir LLC is a multi-category government and commercial procurement and supply partner based in Hialeah, Florida.';

export const PAST_PERFORMANCE_STATEMENT =
  'Premium TechNoir LLC is a new supplier. We quote laboratory and diagnostic supplies, safety and deployment equipment, industrial and facility supplies, municipal and agency programs, and commercial equipment. References are available on request.';

export const SUPPLY_CATEGORIES = [
  {
    title: 'Laboratory & Diagnostic Supplies',
    summary: 'Drug-screening supplies, partner-lab screening coordination, cleanroom consumables, and teaching specimens.',
  },
  {
    title: 'Safety, Tactical & Deployment Equipment',
    summary: 'Safety gear and deployment equipment quoted to the buyer’s written specification.',
  },
  {
    title: 'Industrial, MRO & Facility Supplies',
    summary: 'Maintenance, repair, operations, and facility supplies sourced to the request.',
  },
  {
    title: 'Municipal & Agency Supply Programs',
    summary: 'Quote, purchase-order, and replenishment support for public agencies and institutions.',
  },
  {
    title: 'Commercial Equipment Sourcing',
    summary: 'Commercial equipment and multi-item supply lists quoted for businesses and organizations.',
  },
] as const;

export const NAICS_PROPOSED = [
  { code: '423450', title: 'Medical, Dental, and Hospital Equipment and Supplies Merchant Wholesalers', note: 'Proposed alignment for diagnostic and screening supplies.' },
  { code: '424210', title: "Drugs and Druggists' Sundries Merchant Wholesalers", note: 'Proposed alignment for in-vitro diagnostic products.' },
  { code: '423490', title: 'Other Professional Equipment and Supplies Merchant Wholesalers', note: 'Proposed alignment for laboratory and teaching supplies.' },
  { code: '423840', title: 'Industrial Supplies Merchant Wholesalers', note: 'Proposed alignment for industrial, MRO, and facility supplies.' },
] as const;
