import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import {
  d1ConsumeVerificationToken,
  d1CountRecentVerificationTokens,
  d1InsertVerificationToken,
  getCustomerD1,
} from './d1AccountStore';

export const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** At most this many verification emails per address per hour (sign-up included). */
export const VERIFICATION_EMAILS_PER_HOUR = 3;

interface TokenEntry {
  email: string;
  expiresAt: number;
  createdAt: number;
}

// Local `next dev` only. On the Worker the token lives in Redis or D1, because
// the request that opens the link usually lands on a different isolate.
const TOKENS = globalSingleton('customerVerificationTokens', (): Map<string, TokenEntry> => new Map());

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function redisTokenKey(tokenHash: string): string {
  return `customers:verify:${tokenHash}`;
}

function redisCountKey(email: string): string {
  return `customers:verify-count:${email}`;
}

/** 32 random bytes, base64url-encoded (43 URL-safe characters). */
export function generateVerificationToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isWellFormedVerificationToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export async function hashVerificationToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** How many verification emails were issued for this address in the last hour. */
export async function countRecentVerificationTokens(email: string, nowMs = Date.now()): Promise<number> {
  const normalized = normalizeEmail(email);
  const since = nowMs - 60 * 60 * 1000;
  if (isRedisConfigured()) {
    return Number((await redis.get<number>(redisCountKey(normalized))) ?? 0);
  }
  const d1 = await getCustomerD1();
  if (d1) return d1CountRecentVerificationTokens(d1, normalized, since);
  let n = 0;
  for (const entry of TOKENS.values()) if (entry.email === normalized && entry.createdAt >= since) n += 1;
  return n;
}

/** Issues a single-use verification token. Only its SHA-256 hash is stored. */
export async function createVerificationToken(email: string, nowMs = Date.now()): Promise<string> {
  const normalized = normalizeEmail(email);
  const token = generateVerificationToken();
  const tokenHash = await hashVerificationToken(token);
  const expiresAt = nowMs + VERIFICATION_TOKEN_TTL_MS;

  if (isRedisConfigured()) {
    await redis.set(redisTokenKey(tokenHash), normalized, { px: VERIFICATION_TOKEN_TTL_MS });
    const count = await redis.incr(redisCountKey(normalized));
    if (count === 1) await redis.expire(redisCountKey(normalized), 60 * 60);
    return token;
  }
  const d1 = await getCustomerD1();
  if (d1) {
    await d1InsertVerificationToken(d1, { tokenHash, email: normalized, createdAt: nowMs, expiresAt });
    return token;
  }
  if (!memoryFallbackAllowed()) throw new DurableStoreUnavailable('Email verification');
  TOKENS.set(tokenHash, { email: normalized, expiresAt, createdAt: nowMs });
  return token;
}

/** One-time use: consumes the token if valid and returns its email, otherwise null. */
export async function consumeVerificationToken(token: string, nowMs = Date.now()): Promise<string | null> {
  if (!isWellFormedVerificationToken(token)) return null;
  const tokenHash = await hashVerificationToken(token);

  if (isRedisConfigured()) {
    return (await redis.getdel<string>(redisTokenKey(tokenHash))) ?? null;
  }
  const d1 = await getCustomerD1();
  if (d1) return d1ConsumeVerificationToken(d1, tokenHash, nowMs);

  const entry = TOKENS.get(tokenHash);
  if (!entry) return null;
  TOKENS.delete(tokenHash);
  if (entry.expiresAt <= nowMs) return null;
  return entry.email;
}
