/** Largest approved-quote total this preview will send to Stripe ($1,000,000.00). */
export const MAX_QUOTE_CENTS = 100_000_000;

/** Stripe's minimum charge for USD. */
export const MIN_QUOTE_CENTS = 50;

/**
 * Parses a dollar amount into integer cents.
 * Rejects blank, non-numeric, negative, sub-minimum, over-cap, and more than two decimal places.
 * The returned cents are the only amount a quote payment may charge.
 */
export function dollarsToCents(input: unknown): number | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    const cents = Math.round(input * 100);
    // A numeric input such as 19.999 must not be silently rounded into a charge.
    if (Math.abs(input * 100 - cents) > 0.001) return null;
    return acceptCents(cents);
  }
  if (typeof input !== 'string') return null;

  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return acceptCents(cents);
}

function acceptCents(cents: number): number | null {
  if (!Number.isSafeInteger(cents) || cents < MIN_QUOTE_CENTS || cents > MAX_QUOTE_CENTS) return null;
  return cents;
}

/** Catalog dollars → Stripe unit_amount. Does not accept a separate client price. */
export function catalogUnitAmountCents(catalogPrice: number): number {
  return Math.round(catalogPrice * 100);
}

/** The charge for an approved quote. Callers must not pass a client-supplied amount into this. */
export function quoteChargeCents(quote: { amountCents: number }): number {
  return quote.amountCents;
}

export function formatUsdFromCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}
