/**
 * Single source of truth for FAQ content — rendered on /faq and /support.
 */

export interface FaqItem {
  question: string;
  answer: string;
  link?: { label: string; href: string };
  featured?: boolean;
}

export interface FaqCategory {
  id: string;
  title: string;
  items: FaqItem[];
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'procurement',
    title: 'Procurement & quotes',
    items: [
      {
        question: 'What does Premium TechNoir supply?',
        answer:
          'Premium TechNoir LLC is a multi-category government and commercial procurement and supply partner. We quote laboratory and diagnostic supplies, safety and deployment equipment, industrial and facility supplies, municipal and agency programs, and commercial equipment.',
        link: { label: 'View capabilities', href: '/capabilities' },
        featured: true,
      },
      {
        question: 'Are catalog prices published?',
        answer: 'No. Every catalog item is request-a-quote. The written quote states the price for that request.',
        link: { label: 'Open the catalog', href: '/catalog' },
        featured: true,
      },
      {
        question: 'Can I send a supply list or a recurring order?',
        answer:
          'Yes. Use the quote form for a single item, a multi-item supply list, or recurring replenishment. Include quantities, delivery location, and order frequency.',
        link: { label: 'Request a quote', href: '/quote' },
        featured: true,
      },
    ],
  },
  {
    id: 'buying',
    title: 'Buying & payment',
    items: [
      {
        question: 'How do government and commercial buyers purchase?',
        answer:
          'The standard path is a written quote, then a purchase order, invoice, or approved payment. Government purchase cards are accepted up to $15,000 after a quote is approved.',
        link: { label: 'How to buy', href: '/how-to-buy' },
        featured: true,
      },
      {
        question: 'Where do I submit an RFQ?',
        answer: 'Submit the request on the quote page. A free buyer account is optional.',
        link: { label: 'Request a quote', href: '/quote' },
      },
      {
        question: 'How is delivery handled?',
        answer: 'Delivery timing and destination are confirmed on the written quote and go to the buyer’s designated address.',
        link: { label: 'Delivery information', href: '/support/shipping' },
      },
    ],
  },
  {
    id: 'company',
    title: 'Company & documents',
    items: [
      {
        question: 'Where is Premium TechNoir located?',
        answer: 'Premium TechNoir LLC is a Florida limited liability company in Hialeah, FL 33012.',
        link: { label: 'Contact', href: '/contact' },
      },
      {
        question: 'Can I request a W-9 or Capability Statement?',
        answer: 'Yes. A W-9 and Capability Statement are available on request at directsales@premiumtechnoir.org.',
        link: { label: 'Contact', href: '/contact' },
        featured: true,
      },
      {
        question: 'How do I reach the team?',
        answer:
          'Email directsales@premiumtechnoir.org, use the quote form, or chat with the site assistant. The assistant can point you to /quote for RFQs and supply lists.',
        link: { label: 'Contact', href: '/contact' },
      },
    ],
  },
];

export const FEATURED_FAQS = FAQ_CATEGORIES.flatMap((category) => category.items).filter((item) => item.featured);

export function faqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_CATEGORIES.flatMap((category) =>
      category.items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    ),
  };
}
