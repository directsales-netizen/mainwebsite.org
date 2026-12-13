/** Self-contained (no '@/' imports) so it can be unit-tested with Node's built-in runner. */

const PRODUCT_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export function isValidProductId(productId: unknown): productId is string {
  return typeof productId === 'string' && PRODUCT_ID_PATTERN.test(productId);
}
