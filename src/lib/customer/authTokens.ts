import { randomUUID } from 'node:crypto';
import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import {
  d1ConsumeCustomerToken,
  d1InsertCustomerToken,
  getCustomerD1,
  hashCustomerToken,
  type CustomerTokenKind,
} from '@/lib/customer/d1Store';

/**
 * Shared storage for single-use buyer auth tokens (email verification, magic
 * links). Same backend priority as the customer account store: D1 (BOOKING_DB)
 * first, then Redis, then memory only outside production. Only the SHA-256 of
 * each token is stored.
 */

export interface StoredToken {
  email: string;
  name: string | null;
  expiresAt: number;
}

const MEMORY = globalSingleton('customerAuthTokens', (): Map<string, StoredToken & { kind: CustomerTokenKind }> => new Map());

function redisKey(kind: CustomerTokenKind, hash: string): string {
  return `customers:token:${kind}:${hash}`;
}

export async function storeCustomerToken(
  kind: CustomerTokenKind,
  input: { email: string; name?: string | null; ttlMs: number }
): Promise<string> {
  const token = randomUUID();
  const hash = await hashCustomerToken(token);
  const now = Date.now();
  const entry: StoredToken = {
    email: input.email.trim().toLowerCase(),
    name: input.name ?? null,
    expiresAt: now + input.ttlMs,
  };

  const db = await getCustomerD1();
  if (db) {
    await d1InsertCustomerToken(db, { tokenHash: hash, kind, email: entry.email, name: entry.name, createdAt: now, expiresAt: entry.expiresAt });
    return token;
  }
  if (isRedisConfigured()) {
    await redis.set(redisKey(kind, hash), entry, { px: input.ttlMs });
    return token;
  }
  if (!memoryFallbackAllowed()) throw new DurableStoreUnavailable('Customer sign-in tokens');
  MEMORY.set(hash, { ...entry, kind });
  return token;
}

/** One-time use: returns the stored entry only for the first successful redemption of a valid, unexpired token. */
export async function consumeCustomerToken(kind: CustomerTokenKind, token: string): Promise<StoredToken | null> {
  if (typeof token !== 'string' || !token) return null;
  const hash = await hashCustomerToken(token);
  const now = Date.now();

  const db = await getCustomerD1();
  if (db) {
    const row = await d1ConsumeCustomerToken(db, hash, kind, now);
    return row ? { email: row.email, name: row.name, expiresAt: 0 } : null;
  }
  if (isRedisConfigured()) {
    const key = redisKey(kind, hash);
    const entry = await redis.getdel<StoredToken>(key);
    if (!entry || entry.expiresAt < now) return null;
    return entry;
  }
  if (!memoryFallbackAllowed()) throw new DurableStoreUnavailable('Customer sign-in tokens');
  const entry = MEMORY.get(hash);
  if (!entry || entry.kind !== kind) return null;
  MEMORY.delete(hash);
  if (entry.expiresAt < now) return null;
  return { email: entry.email, name: entry.name, expiresAt: entry.expiresAt };
}
