import {
  AI_WEBSITE_PLAN_NAMES,
  catalogPriceUsd,
  formatPackagePrice,
  isAiWebsitePlan,
} from '@/lib/aiWebsites/packages';

export const PROCUREMENT_PLAN_OPTIONS = [
  'Written quote / purchase order',
  'Purchase card',
  'Invoice and net terms',
  'Recurring replenishment',
  'Other',
] as const;

export const PLAN_OPTIONS = [...PROCUREMENT_PLAN_OPTIONS, ...AI_WEBSITE_PLAN_NAMES] as const;

export type PlanOption = (typeof PLAN_OPTIONS)[number];

export const PAYMENT_METHODS = ['paypal_invoice', 'zelle'] as const;
export type PreferredPaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PreferredPaymentMethod, string> = {
  paypal_invoice: 'PayPal invoice',
  zelle: 'Zelle',
};

export const PAYMENT_INSTRUCTION =
  "You'll receive a formal PayPal invoice from Premium TechNoir LLC for this request. Please pay only through that invoice (or Zelle if we confirm it with you), quoting your reference number. Work starts after payment.";

export function isPlanOption(value: string): value is PlanOption {
  return (PLAN_OPTIONS as readonly string[]).includes(value);
}

export function isPreferredPaymentMethod(value: string): value is PreferredPaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}

/** Exact catalog price for invoiceable packages. Procurement plans have no fixed price. */
export function planPriceUsd(plan: string): number | null {
  return catalogPriceUsd(plan);
}

export function planSelectLabel(plan: PlanOption, locale: 'en' | 'es' = 'en'): string {
  const price = planPriceUsd(plan);
  if (price === null) return plan;
  return `${plan} — ${formatPackagePrice(price, locale)}`;
}

export function isFixedPricePlan(plan: string): boolean {
  return isAiWebsitePlan(plan);
}

/** Optional owner note shown after a plan request. Empty unless PAYMENT_INSTRUCTIONS_NOTE is set. */
export function paymentInstructionsNote(
  value: string | undefined | null = process.env.PAYMENT_INSTRUCTIONS_NOTE
): string {
  return value?.trim() ?? '';
}

export function formatPurchaseReference(year: number, sequence: number): string {
  return `PTN-${year}-${String(sequence).padStart(4, '0')}`;
}
