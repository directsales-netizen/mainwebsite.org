/**
 * Single source of truth for FAQ content — rendered on /faq (full list,
 * with FAQPage JSON-LD) and /support (the `featured` subset). Answers only
 * restate policies already published elsewhere on the site; link to the
 * policy page rather than restating details that may change.
 */

export interface FaqItem {
  question: string;
  answer: string;
  /** Optional follow-up link rendered under the answer. */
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
    id: 'devices',
    title: 'Devices & condition',
    items: [
      {
        question: 'What do the condition grades (A–D) mean?',
        answer:
          'Every device is professionally tested and assigned a grade from A (like new) to D (acceptable, heavy signs of use). Each listing shows the grade along with what’s included.',
        link: { label: 'See the full grade breakdown', href: '/sustainability' },
        featured: true,
      },
      {
        question: 'How is a refurbished device different from a used one?',
        answer:
          'Refurbished devices go through professional inspection, testing, and repair before sale, and are backed by a warranty. A used device sold as-is typically has none of that.',
        featured: true,
      },
      {
        question: 'How do I find a specific model?',
        answer:
          'Use inventory search to look up a model by name, or browse the shop by category, grade, and price.',
        link: { label: 'Search inventory', href: '/search' },
      },
    ],
  },
  {
    id: 'orders',
    title: 'Orders, payment & shipping',
    items: [
      {
        question: 'Do you offer financing or payment plans?',
        answer:
          'We currently accept standard payment methods at checkout. If you have a specific financing question, our support team can help.',
        featured: true,
      },
      {
        question: 'Where can I see my order status?',
        answer:
          'Signed-in customers can view every order, its status, and its receipt from their account. You can also contact support with your order number.',
        link: { label: 'Go to your orders', href: '/account/orders' },
      },
      {
        question: 'How long does shipping take?',
        answer: 'Delivery timeframes, carriers, and tracking details are listed on our shipping page.',
        link: { label: 'Shipping information', href: '/support/shipping' },
      },
    ],
  },
  {
    id: 'warranty-returns',
    title: 'Warranty & returns',
    items: [
      {
        question: 'How long is the warranty?',
        answer:
          'Every device ships with a minimum 30-day warranty covering full functionality. Some listings include a longer warranty — check the product listing for specifics.',
        link: { label: 'Warranty details', href: '/support/warranty' },
        featured: true,
      },
      {
        question: 'Can I return a device if it’s not right for me?',
        answer: 'Yes. See our Returns page for the window and process, or start a return from your account order history.',
        link: { label: 'Returns', href: '/support/returns' },
        featured: true,
      },
    ],
  },
  {
    id: 'repairs-support',
    title: 'Repairs & support',
    items: [
      {
        question: 'Do you repair devices you didn’t sell?',
        answer:
          'Send us a repair request with the device model and what’s wrong. We’ll review it and reply with next steps — including whether it’s serviceable — before any work begins.',
        link: { label: 'Request a repair', href: '/support/contact?type=warranty_repair' },
      },
      {
        question: 'Will I know the cost before a repair starts?',
        answer: 'Yes. We diagnose first and share our findings and a quote; no repair work starts without your approval.',
        link: { label: 'How repairs work', href: '/repairs' },
      },
      {
        question: 'How do I reach support?',
        answer:
          'Email or call us during business hours, send a request through the contact form, or chat with our AI assistant any time from the button in the bottom-right corner.',
        link: { label: 'Contact options', href: '/support/contact' },
      },
    ],
  },
];

export const FEATURED_FAQS: FaqItem[] = FAQ_CATEGORIES.flatMap((category) => category.items.filter((item) => item.featured));

/** schema.org FAQPage structured data for every question on /faq. */
export function faqJsonLd(categories: FaqCategory[] = FAQ_CATEGORIES) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: categories.flatMap((category) =>
      category.items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      }))
    ),
  };
}
