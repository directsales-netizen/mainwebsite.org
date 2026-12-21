import { consumeCustomerToken, storeCustomerToken } from '@/lib/customer/authTokens';

// Shorter TTL than email-verification tokens (24h) since redeeming this one
// grants a live session directly rather than just flipping a flag.
const TOKEN_TTL_MS = 15 * 60 * 1000;

/** Creates a 15-minute magic-link token, persisted in D1 (BOOKING_DB) when available. */
export async function createMagicLinkToken(email: string, name: string): Promise<string> {
  return storeCustomerToken('magic_link', { email, name, ttlMs: TOKEN_TTL_MS });
}

/** One-time use — consumes the token if valid. */
export async function consumeMagicLinkToken(token: string): Promise<{ email: string; name: string } | null> {
  const entry = await consumeCustomerToken('magic_link', token);
  return entry ? { email: entry.email, name: entry.name ?? '' } : null;
}
