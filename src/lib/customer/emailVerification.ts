import { consumeCustomerToken, storeCustomerToken } from '@/lib/customer/authTokens';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** Creates a 24-hour email-verification token, persisted in D1 (BOOKING_DB) when available. */
export async function createVerificationToken(email: string): Promise<string> {
  return storeCustomerToken('email_verification', { email, ttlMs: TOKEN_TTL_MS });
}

/** One-time use — consumes the token if valid, returns the associated email. */
export async function consumeVerificationToken(token: string): Promise<string | null> {
  const entry = await consumeCustomerToken('email_verification', token);
  return entry ? entry.email : null;
}
