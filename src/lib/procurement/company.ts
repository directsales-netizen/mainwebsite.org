/** Public company facts that are safe to show. Unverified registrations stay off the site. */

export const COMPANY_LEGAL_NAME = 'Premium TechNoir LLC';
export const COMPANY_ENTITY = 'Florida limited liability company';
export const COMPANY_CITY = 'Hialeah, FL 33012';
export const COMPANY_EMAIL = 'directsales@premiumtechnoir.org';
export const COMPANY_PHONE_DISPLAY = '(954) 356-7968';
export const COMPANY_PHONE_TEL = '+19543567968';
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
  'Premium TechNoir LLC is a commercial and institutional procurement and supply partner based in Hialeah, Florida.';

export const PAST_PERFORMANCE_STATEMENT =
  'Premium TechNoir LLC is a new supplier. We quote laboratory and clinical consumables, cleanroom and controlled-environment supplies, diagnostic and screening supplies, commercial and institutional operations supplies, and custom multi-item sourcing. References are available on request.';

export const SUPPLY_CATEGORIES = [
  {
    title: 'Laboratory & Clinical Consumables',
    summary: 'Laboratory and clinical consumables quoted to the buyer’s written specification.',
  },
  {
    title: 'Cleanroom & Controlled-Environment Supplies',
    summary: 'Cleanroom and controlled-environment supplies quoted to the request.',
  },
  {
    title: 'Diagnostic & Screening Supplies',
    summary: 'Diagnostic and screening supplies quoted to the buyer’s written specification.',
  },
  {
    title: 'Commercial & Institutional Operations Supplies',
    summary: 'Operations supplies for businesses, facilities, schools, clinics, and institutions.',
  },
  {
    title: 'Custom Multi-Item Sourcing',
    summary: 'Multi-item supply lists and recurring replenishment quoted as one request.',
  },
] as const;

export const NAICS_PROPOSED = [
  { code: '423450', title: 'Medical, Dental, and Hospital Equipment and Supplies Merchant Wholesalers', note: 'Proposed alignment for diagnostic and screening supplies.' },
  { code: '424210', title: "Drugs and Druggists' Sundries Merchant Wholesalers", note: 'Proposed alignment for in-vitro diagnostic products.' },
  { code: '423490', title: 'Other Professional Equipment and Supplies Merchant Wholesalers', note: 'Proposed alignment for laboratory and clinical supplies.' },
  { code: '423840', title: 'Industrial Supplies Merchant Wholesalers', note: 'Proposed alignment for industrial, MRO, and facility supplies.' },
] as const;
