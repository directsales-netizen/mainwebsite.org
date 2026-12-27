/** Public company facts that are safe to show. Unverified registrations stay off the site. */

export const COMPANY_LEGAL_NAME = 'Premium TechNoir LLC';
export const COMPANY_CITY = 'Hialeah, Florida';
export const COMPANY_OWNER = 'Daniela Miranda, Owner';
export const COMPANY_EMAIL = 'directsales@premiumtechnoir.org';
export const COMPANY_PHONE_DISPLAY = '(786) 984-2420';
export const COMPANY_PHONE_TEL = '+17869842420';

export const PAST_PERFORMANCE_STATEMENT =
  'Premium TechNoir LLC is a new government supplier. We have prepared and submitted quotes to Miami-Dade County and federal buyers for laboratory, drug-screening, specimen, and cleaning supplies. References from our owner’s professional experience are available on request.';

export const NAICS_PROPOSED = [
  { code: '423450', title: 'Medical, Dental, and Hospital Equipment and Supplies Merchant Wholesalers', note: 'Proposed primary alignment for diagnostic and screening supplies. Confirm on SAM when registration is active.' },
  { code: '424210', title: "Drugs and Druggists' Sundries Merchant Wholesalers", note: 'Proposed secondary alignment for in-vitro diagnostic products.' },
  { code: '423490', title: 'Other Professional Equipment and Supplies Merchant Wholesalers', note: 'Proposed secondary alignment for laboratory and teaching supplies.' },
  { code: '423430', title: 'Computer and Computer Peripheral Equipment and Software Merchant Wholesalers', note: 'Secondary line: refurbished technology at /technology.' },
] as const;
