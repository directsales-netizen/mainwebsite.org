import { AI_WEBSITE_PACKAGES, type AiWebsitePackageId } from '@/lib/aiWebsites/packages';

export type AiWebsitesLocale = 'en' | 'es';

export interface PackageCopy {
  id: AiWebsitePackageId;
  name: string;
  priceLabel: string;
  meta: string;
  features: string[];
}

export interface AiWebsitesCopy {
  locale: AiWebsitesLocale;
  htmlLang: 'en' | 'es';
  path: string;
  alternatePath: string;
  navLabel: string;
  languageSwitchLabel: string;
  languageSwitchHref: string;
  metadataTitle: string;
  metadataDescription: string;
  eyebrow: string;
  title: string;
  intro: string;
  aiHeading: string;
  websitesHeading: string;
  websitesIntro: string;
  websitesIncludeHeading: string;
  websitesInclude: string[];
  bundlesHeading: string;
  bundlesIntro: string;
  orderHeading: string;
  orderSteps: string[];
  goodToKnowHeading: string;
  goodToKnow: string[];
  requestCta: string;
  contactHeading: string;
  packages: PackageCopy[];
}

const PACKAGE_BY_ID = Object.fromEntries(AI_WEBSITE_PACKAGES.map((pkg) => [pkg.id, pkg])) as Record<
  AiWebsitePackageId,
  (typeof AI_WEBSITE_PACKAGES)[number]
>;

function priceLabel(id: AiWebsitePackageId, locale: AiWebsitesLocale): string {
  const amount = PACKAGE_BY_ID[id].priceUsd;
  const formatted = amount.toLocaleString(locale === 'es' ? 'es-US' : 'en-US');
  return locale === 'es' ? `$${formatted}` : `$${formatted}`;
}

export const AI_WEBSITES_EN: AiWebsitesCopy = {
  locale: 'en',
  htmlLang: 'en',
  path: '/services/ai-websites',
  alternatePath: '/es/services/ai-websites',
  navLabel: 'AI Setup & Websites',
  languageSwitchLabel: 'Español',
  languageSwitchHref: '/es/services/ai-websites',
  metadataTitle: 'AI Assistant Setup and Starter Websites — Premium TechNoir',
  metadataDescription:
    'Bilingual AI assistant setup and starter websites from Premium TechNoir LLC in Hialeah, FL. Request a package; payment is by PayPal invoice or Zelle after scope confirmation.',
  eyebrow: 'AI Setup & Websites',
  title: 'AI Assistant Setup and Starter Websites',
  intro:
    'Premium TechNoir is a Hialeah business offering bilingual service in English and Spanish. With a background in logistics, dispatch, and customer service, we help you organize everyday customer questions and replies.',
  aiHeading: 'AI Assistant Setup',
  websitesHeading: 'Starter Websites',
  websitesIntro:
    'A simple, mobile-friendly website where customers can see what you offer and contact you. Available whether you are starting from nothing or replacing an existing site.',
  websitesIncludeHeading: 'Every website includes',
  websitesInclude: [
    'Mobile-friendly design using your logo, photos, and business information',
    'Contact/quote request form that sends messages to one business email',
    'Tap-to-call and tap-to-email buttons',
    'Link to your existing Google Business Profile, with a directions link',
    'Basic page titles and descriptions, testing, and handover to your account',
  ],
  bundlesHeading: 'Bundles',
  bundlesIntro: 'Website + AI assistant. The bundle price equals the two package prices added together.',
  orderHeading: 'How to order',
  orderSteps: [
    'Request a package here, call 954-356-7968, or email directsales@premiumtechnoir.org.',
    'We confirm the scope and check that your existing tools are compatible before sending payment details.',
    'Pay the full amount by PayPal invoice from Premium TechNoir LLC (or Zelle), then send your business information.',
  ],
  goodToKnowHeading: 'Good to know',
  goodToKnow: [
    'All prices are one-time setup fees in USD, plus any applicable sales tax.',
    'Full payment is required before work begins.',
    'Delivery time starts once payment and all required information and access are received; it does not include weekends or holidays.',
    'You review the work before anything customer-facing is turned on.',
    'Third-party costs (AI subscriptions, chatbot tools, domains, hosting, form services) are separate and paid directly by you; we confirm known costs before you pay.',
    'Your accounts remain yours; please do not send passwords by email.',
    'Website packages use your existing Google Business Profile; creating a new profile, custom booking or payment systems, and ongoing maintenance are not included.',
    'AI can make mistakes, so review replies before sending or publishing them.',
    'Do not submit medical, financial, or other sensitive customer information.',
    'No guarantee of sales, bookings, search rankings, or other business results.',
  ],
  requestCta: 'Request this',
  contactHeading: 'Premium TechNoir LLC',
  packages: [
    {
      id: 'intro',
      name: 'Intro',
      priceLabel: priceLabel('intro', 'en'),
      meta: 'One language: English or Spanish · Paid upfront · Turnaround: 2 business days',
      features: [
        'AI assistant set up in your own account, with information about your business and up to 10 frequently asked questions',
        '5 AI-assisted email and message templates: new inquiry, appointment request, quote request, confirmation, and follow-up',
        '5 Google Business Profile review-reply drafts: positive, neutral, and negative reviews',
        '20-minute remote walkthrough and a written guide',
        '1 round of revisions within 7 days after delivery',
      ],
    },
    {
      id: 'business',
      name: 'Business',
      priceLabel: priceLabel('business', 'en'),
      meta: 'Bilingual: English and Spanish · Paid upfront · Turnaround: 3 business days',
      features: [
        'Everything in Intro, expanded to English and Spanish',
        'Up to 20 frequently asked questions',
        '10 email and message templates and 10 Google review-reply drafts in total',
        '1 automatic reply for booking or quote requests in your existing email or website form',
        '30-minute remote walkthrough (instead of 20)',
        '2 rounds of revisions within 7 days after delivery',
      ],
    },
    {
      id: 'complete',
      name: 'Complete',
      priceLabel: priceLabel('complete', 'en'),
      meta: 'Bilingual, with a customer-facing chat · Paid upfront · Turnaround: 5 business days',
      features: [
        'Everything in Business',
        'Up to 30 frequently asked questions',
        'AI FAQ chat installed on one website, or delivered as a shareable chat page if you have no website',
        'Chat identifies itself as AI and directs customers to your phone or email',
        'A second automatic reply, so both booking and quote requests are covered',
        '45-minute remote walkthrough (instead of 30)',
      ],
    },
    {
      id: 'one-page-website',
      name: 'One-Page Website',
      priceLabel: priceLabel('one-page-website', 'en'),
      meta: 'One language · Paid upfront · 3 business days',
      features: [
        '1 single-page site with sections for your services, about you, hours, and contact',
        'Up to 6 photos supplied by you',
        '1 round of revisions before launch',
      ],
    },
    {
      id: 'three-page-website',
      name: 'Three-Page Website',
      priceLabel: priceLabel('three-page-website', 'en'),
      meta: 'One language · Paid upfront · 5 business days',
      features: [
        '3 pages, for example Home, Services, and Contact',
        'Up to 15 photos supplied by you',
        'Add links to your existing booking, ordering, or social media pages',
        '2 rounds of revisions before launch',
      ],
    },
    {
      id: 'five-page-bilingual-website',
      name: 'Five-Page Bilingual Website',
      priceLabel: priceLabel('five-page-bilingual-website', 'en'),
      meta: 'Bilingual · Paid upfront · 7 business days',
      features: [
        '5 pages, for example Home, Services, About, Gallery, and Contact',
        'Both English and Spanish versions',
        'Up to 25 photos supplied by you',
        'Links to your existing booking, ordering, or social media pages',
        '2 rounds of revisions before launch',
      ],
    },
    {
      id: 'starter-bundle',
      name: 'Starter Bundle',
      priceLabel: priceLabel('starter-bundle', 'en'),
      meta: 'One-Page Website ($299) + Intro AI ($199) · 4 business days',
      features: ['One-Page Website ($299) + Intro AI ($199)', '4 business days'],
    },
    {
      id: 'growth-bundle',
      name: 'Growth Bundle',
      priceLabel: priceLabel('growth-bundle', 'en'),
      meta: 'Three-Page Website ($499) + Business AI ($349) · 6 business days',
      features: ['Three-Page Website ($499) + Business AI ($349)', '6 business days'],
    },
    {
      id: 'full-bundle',
      name: 'Full Bundle',
      priceLabel: priceLabel('full-bundle', 'en'),
      meta: 'Five-Page Bilingual Website ($699) + Complete AI ($500) · 8 business days',
      features: ['Five-Page Bilingual Website ($699) + Complete AI ($500)', '8 business days'],
    },
  ],
};

export const AI_WEBSITES_ES: AiWebsitesCopy = {
  locale: 'es',
  htmlLang: 'es',
  path: '/es/services/ai-websites',
  alternatePath: '/services/ai-websites',
  navLabel: 'IA y Sitios Web',
  languageSwitchLabel: 'English',
  languageSwitchHref: '/services/ai-websites',
  metadataTitle: 'Configuración de asistente de IA y sitios web iniciales — Premium TechNoir',
  metadataDescription:
    'Configuración bilingüe de asistente de IA y sitios web iniciales de Premium TechNoir LLC en Hialeah, FL. Solicite un paquete; el pago es por factura de PayPal o Zelle después de confirmar el alcance.',
  eyebrow: 'IA y Sitios Web',
  title: 'Configuración de asistente de IA y sitios web iniciales',
  intro:
    'Premium TechNoir es un negocio de Hialeah que ofrece servicio bilingüe en inglés y español. Con experiencia en logística, despacho y servicio al cliente, le ayudamos a organizar las preguntas y respuestas cotidianas de sus clientes.',
  aiHeading: 'Configuración de asistente de IA',
  websitesHeading: 'Sitios web iniciales',
  websitesIntro:
    'Un sitio web sencillo y compatible con celulares donde sus clientes pueden ver lo que usted ofrece y comunicarse con usted. Disponible tanto si empieza desde cero como si reemplaza un sitio existente.',
  websitesIncludeHeading: 'Cada sitio web incluye',
  websitesInclude: [
    'Diseño compatible con celulares usando su logotipo, fotos e información del negocio',
    'Formulario de contacto o solicitud de cotización que envía los mensajes a un correo del negocio',
    'Botones para llamar y enviar correo con un toque',
    'Enlace a su perfil existente de Google Business, con un enlace de cómo llegar',
    'Títulos y descripciones básicos de página, pruebas y entrega a su cuenta',
  ],
  bundlesHeading: 'Paquetes combinados',
  bundlesIntro: 'Sitio web + asistente de IA. El precio del paquete combinado es la suma de los dos paquetes.',
  orderHeading: 'Cómo ordenar',
  orderSteps: [
    'Solicite un paquete aquí, llame al 954-356-7968 o escriba a directsales@premiumtechnoir.org.',
    'Confirmamos el alcance y verificamos que sus herramientas actuales sean compatibles antes de enviar los datos de pago.',
    'Pague el monto completo mediante factura de PayPal de Premium TechNoir LLC (o Zelle) y luego envíe la información de su negocio.',
  ],
  goodToKnowHeading: 'Información importante',
  goodToKnow: [
    'Todos los precios son tarifas únicas de configuración en USD, más el impuesto sobre las ventas que corresponda.',
    'Se requiere el pago completo antes de comenzar el trabajo.',
    'El plazo de entrega comienza cuando se reciben el pago y toda la información y el acceso requeridos; no incluye fines de semana ni días feriados.',
    'Usted revisa el trabajo antes de activar cualquier elemento visible para sus clientes.',
    'Los costos de terceros (suscripciones de IA, herramientas de chat, dominios, hospedaje, servicios de formularios) son aparte y los paga usted directamente; confirmamos los costos conocidos antes de que pague.',
    'Sus cuentas siguen siendo suyas; por favor no envíe contraseñas por correo electrónico.',
    'Los paquetes de sitio web usan su perfil existente de Google Business; no se incluye crear un perfil nuevo, sistemas personalizados de reservas o pagos, ni mantenimiento continuo.',
    'La IA puede cometer errores, así que revise las respuestas antes de enviarlas o publicarlas.',
    'No envíe información médica, financiera ni otra información sensible de clientes.',
    'No hay garantía de ventas, reservas, posicionamiento en búsquedas ni otros resultados comerciales.',
  ],
  requestCta: 'Solicitar',
  contactHeading: 'Premium TechNoir LLC',
  packages: [
    {
      id: 'intro',
      name: 'Intro',
      priceLabel: priceLabel('intro', 'es'),
      meta: 'Un idioma: inglés o español · Pago por adelantado · Entrega: 2 días hábiles',
      features: [
        'Asistente de IA configurado en su propia cuenta, con información de su negocio y hasta 10 preguntas frecuentes',
        '5 plantillas de correo y mensaje asistidas por IA: nueva consulta, solicitud de cita, solicitud de cotización, confirmación y seguimiento',
        '5 borradores de respuesta a reseñas de Google Business Profile: reseñas positivas, neutrales y negativas',
        'Recorrido remoto de 20 minutos y una guía escrita',
        '1 ronda de revisiones dentro de los 7 días posteriores a la entrega',
      ],
    },
    {
      id: 'business',
      name: 'Business',
      priceLabel: priceLabel('business', 'es'),
      meta: 'Bilingüe: inglés y español · Pago por adelantado · Entrega: 3 días hábiles',
      features: [
        'Todo lo de Intro, ampliado a inglés y español',
        'Hasta 20 preguntas frecuentes',
        '10 plantillas de correo y mensaje y 10 borradores de respuesta a reseñas de Google en total',
        '1 respuesta automática para solicitudes de cita o cotización en su correo o formulario web actual',
        'Recorrido remoto de 30 minutos (en lugar de 20)',
        '2 rondas de revisiones dentro de los 7 días posteriores a la entrega',
      ],
    },
    {
      id: 'complete',
      name: 'Complete',
      priceLabel: priceLabel('complete', 'es'),
      meta: 'Bilingüe, con un chat visible para clientes · Pago por adelantado · Entrega: 5 días hábiles',
      features: [
        'Todo lo de Business',
        'Hasta 30 preguntas frecuentes',
        'Chat de preguntas frecuentes con IA instalado en un sitio web, o entregado como una página de chat para compartir si no tiene sitio web',
        'El chat se identifica como IA y dirige a los clientes a su teléfono o correo',
        'Una segunda respuesta automática, para cubrir tanto las solicitudes de cita como las de cotización',
        'Recorrido remoto de 45 minutos (en lugar de 30)',
      ],
    },
    {
      id: 'one-page-website',
      name: 'Sitio web de una página',
      priceLabel: priceLabel('one-page-website', 'es'),
      meta: 'Un idioma · Pago por adelantado · 3 días hábiles',
      features: [
        '1 sitio de una sola página con secciones de sus servicios, acerca de usted, horario y contacto',
        'Hasta 6 fotos proporcionadas por usted',
        '1 ronda de revisiones antes del lanzamiento',
      ],
    },
    {
      id: 'three-page-website',
      name: 'Sitio web de tres páginas',
      priceLabel: priceLabel('three-page-website', 'es'),
      meta: 'Un idioma · Pago por adelantado · 5 días hábiles',
      features: [
        '3 páginas, por ejemplo Inicio, Servicios y Contacto',
        'Hasta 15 fotos proporcionadas por usted',
        'Enlaces a sus páginas actuales de reservas, pedidos o redes sociales',
        '2 rondas de revisiones antes del lanzamiento',
      ],
    },
    {
      id: 'five-page-bilingual-website',
      name: 'Sitio web bilingüe de cinco páginas',
      priceLabel: priceLabel('five-page-bilingual-website', 'es'),
      meta: 'Bilingüe · Pago por adelantado · 7 días hábiles',
      features: [
        '5 páginas, por ejemplo Inicio, Servicios, Acerca de, Galería y Contacto',
        'Versiones en inglés y en español',
        'Hasta 25 fotos proporcionadas por usted',
        'Enlaces a sus páginas actuales de reservas, pedidos o redes sociales',
        '2 rondas de revisiones antes del lanzamiento',
      ],
    },
    {
      id: 'starter-bundle',
      name: 'Paquete Starter',
      priceLabel: priceLabel('starter-bundle', 'es'),
      meta: 'Sitio web de una página ($299) + IA Intro ($199) · 4 días hábiles',
      features: ['Sitio web de una página ($299) + IA Intro ($199)', '4 días hábiles'],
    },
    {
      id: 'growth-bundle',
      name: 'Paquete Growth',
      priceLabel: priceLabel('growth-bundle', 'es'),
      meta: 'Sitio web de tres páginas ($499) + IA Business ($349) · 6 días hábiles',
      features: ['Sitio web de tres páginas ($499) + IA Business ($349)', '6 días hábiles'],
    },
    {
      id: 'full-bundle',
      name: 'Paquete Full',
      priceLabel: priceLabel('full-bundle', 'es'),
      meta: 'Sitio web bilingüe de cinco páginas ($699) + IA Complete ($500) · 8 días hábiles',
      features: ['Sitio web bilingüe de cinco páginas ($699) + IA Complete ($500)', '8 días hábiles'],
    },
  ],
};

export function aiWebsitesCopy(locale: AiWebsitesLocale): AiWebsitesCopy {
  return locale === 'es' ? AI_WEBSITES_ES : AI_WEBSITES_EN;
}

export function packagesByGroup(copy: AiWebsitesCopy, group: 'ai' | 'website' | 'bundle'): PackageCopy[] {
  return copy.packages.filter((item) => PACKAGE_BY_ID[item.id].group === group);
}

/** Invoice/plan-request name stays in English so D1 records and PayPal invoices match the catalog. */
export function invoicePlanName(id: AiWebsitePackageId): string {
  return PACKAGE_BY_ID[id].name;
}
