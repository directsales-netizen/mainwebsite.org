import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Verifies a Paysafe Payments API webhook.
 *
 * Per https://developer.paysafe.com/en/api-docs/payments-api/configure-webhooks/ :
 * signature = base64(HMAC_SHA256(hmacKey, UTF-8 request body)), sent in the
 * `Signature` header. `rawBody` must be the exact bytes received — never a
 * re-serialized JSON object, which can differ in key order and whitespace.
 *
 * Self-contained (no app imports) so it can be unit-tested directly.
 */
export function verifyPaysafeWebhookSignature(rawBody: string, signatureHeader: string | null, hmacKey: string): boolean {
  if (!signatureHeader || !hmacKey) return false;

  const expected = createHmac('sha256', hmacKey).update(rawBody, 'utf8').digest();

  let received: Buffer;
  try {
    received = Buffer.from(signatureHeader.trim(), 'base64');
  } catch {
    return false;
  }

  // timingSafeEqual throws on length mismatch — check first, compare in constant time.
  if (received.length !== expected.length) return false;
  return timingSafeEqual(received, expected);
}
