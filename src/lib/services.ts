/**
 * Content for /services and /repairs. Describes only offerings the site
 * already supports end-to-end (shop, repair requests via the contact form,
 * AI assistant, partnerships, warranty). Pricing and turnaround are
 * deliberately not stated here — they're quoted per device.
 */

export interface ServiceOffering {
  id: string;
  title: string;
  summary: string;
  points: string[];
  href: string;
  cta: string;
  icon: 'devices' | 'repair' | 'support' | 'business' | 'warranty' | 'sustainability';
}

export const SERVICE_OFFERINGS: ServiceOffering[] = [
  {
    id: 'refurbished-devices',
    title: 'Refurbished Devices',
    summary: 'Professionally tested MacBooks, iMacs, iPads, iPhones, Windows PCs, and accessories — honestly graded A to D.',
    points: ['Transparent condition grading', 'Minimum 30-day warranty', 'Secure checkout'],
    href: '/shop',
    cta: 'Shop devices',
    icon: 'devices',
  },
  {
    id: 'repair',
    title: 'Repair & Diagnostics',
    summary: 'Diagnostic-led repair designed to extend the useful life of every serviceable device.',
    points: ['Diagnosis before any work', 'Quote shared for your approval', 'Tested before it’s returned'],
    href: '/repairs',
    cta: 'How repairs work',
    icon: 'repair',
  },
  {
    id: 'technical-support',
    title: 'Technical Support',
    summary: 'Product guidance and troubleshooting from our team, plus an AI assistant available on every page.',
    points: ['Email and phone support', 'AI assistant, any time', 'Help choosing the right device'],
    href: '/support',
    cta: 'Get support',
    icon: 'support',
  },
  {
    id: 'business-solutions',
    title: 'Business Solutions',
    summary: 'Sustainable technology sourcing and support for entrepreneurs, teams, and community organizations.',
    points: ['Multi-device sourcing', 'Vendor and partner programs', 'Ongoing support relationships'],
    href: '/partnerships',
    cta: 'Explore partnerships',
    icon: 'business',
  },
  {
    id: 'warranty',
    title: 'Warranty Coverage',
    summary: 'Every device we sell is backed by a warranty covering full functionality.',
    points: ['Minimum 30 days on every device', 'Simple claim process', 'Longer coverage on select listings'],
    href: '/support/warranty',
    cta: 'Warranty details',
    icon: 'warranty',
  },
  {
    id: 'sustainability',
    title: 'Responsible Reuse',
    summary: 'Refurbishing instead of discarding keeps working technology in use and out of landfills.',
    points: ['Four-step refurbishment process', 'Honest grading', 'Measurable impact'],
    href: '/sustainability',
    cta: 'Our impact',
    icon: 'sustainability',
  },
];

export interface RepairStep {
  title: string;
  description: string;
}

export const REPAIR_STEPS: RepairStep[] = [
  {
    title: 'Tell us what’s wrong',
    description: 'Send a repair request with your device model and the issue. We reply with next steps.',
  },
  {
    title: 'Diagnosis',
    description: 'We test the device to find the root cause — not just the symptom — and confirm whether it’s serviceable.',
  },
  {
    title: 'Quote & approval',
    description: 'You get our findings and a quote. Nothing is repaired until you approve it.',
  },
  {
    title: 'Repair & testing',
    description: 'We complete the repair, then run the device through functional testing before it goes back to you.',
  },
];

export const REPAIR_COMMON_ISSUES: string[] = [
  'Screens and displays',
  'Batteries and charging',
  'Keyboards and trackpads',
  'Ports and connectors',
  'Logic board and power faults',
  'Storage and performance',
  'Software restore and setup',
  'Water and impact damage assessment',
];

/** Contact-form request type pre-selected by repair CTAs (see ContactRequestForm). */
export const REPAIR_REQUEST_HREF = '/support/contact?type=warranty_repair';
