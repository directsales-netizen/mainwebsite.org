/** Catalog subtotal is dollars. Providers charge integer cents. */
export function expectedAmountMinor(subtotal: number): number {
  return Math.round(subtotal * 100);
}

export function paypalValueToMinor(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return undefined;
  return Math.round(amount * 100);
}

/**
 * True only when the captured minor-unit amount and currency match the cart
 * that was priced on the server. A missing amount does not match.
 */
export function paidAmountMatches(subtotal: number, paidMinor: number | undefined, currency?: string | null): boolean {
  if (paidMinor === undefined || !Number.isInteger(paidMinor)) return false;
  if (currency && currency.toUpperCase() !== 'USD') return false;
  return paidMinor === expectedAmountMinor(subtotal);
}
