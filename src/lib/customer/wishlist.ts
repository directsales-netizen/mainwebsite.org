import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';

/**
 * Customer wishlists, keyed by verified session email.
 *
 * Stored in Redis when configured (one hash per customer: productId → ISO
 * date added), so a wishlist survives across serverless/Worker instances.
 * Falls back to per-instance memory until Redis is configured — the same
 * "degrade until configured" convention as src/lib/admin/requests.ts.
 */

export { isValidProductId } from '@/lib/customer/wishlistValidation';

const MAX_ITEMS = 200;

const MEMORY = globalSingleton('customerWishlist', (): Map<string, Map<string, string>> => new Map());

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function wishlistKey(email: string): string {
  return `wishlist:${normalizeEmail(email)}`;
}

export async function getWishlistForEmail(email: string): Promise<{ productId: string; createdAt: string }[]> {
  let entries: [string, string][];
  if (isRedisConfigured()) {
    const stored = await redis.hgetall<Record<string, string>>(wishlistKey(email));
    entries = Object.entries(stored ?? {});
  } else {
    entries = [...(MEMORY.get(normalizeEmail(email)) ?? new Map<string, string>()).entries()];
  }
  return entries
    .map(([productId, createdAt]) => ({ productId, createdAt: String(createdAt) }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Returns false when the wishlist is full, so the route can answer 409 instead of growing without bound. */
export async function addToWishlist(email: string, productId: string): Promise<boolean> {
  const now = new Date().toISOString();
  if (isRedisConfigured()) {
    const key = wishlistKey(email);
    if ((await redis.hexists(key, productId)) === 1) return true;
    if ((await redis.hlen(key)) >= MAX_ITEMS) return false;
    await redis.hset(key, { [productId]: now });
    return true;
  }
  const normalized = normalizeEmail(email);
  const list = MEMORY.get(normalized) ?? new Map<string, string>();
  if (list.has(productId)) return true;
  if (list.size >= MAX_ITEMS) return false;
  list.set(productId, now);
  MEMORY.set(normalized, list);
  return true;
}

export async function removeFromWishlist(email: string, productId: string): Promise<boolean> {
  if (isRedisConfigured()) {
    return (await redis.hdel(wishlistKey(email), productId)) > 0;
  }
  return MEMORY.get(normalizeEmail(email))?.delete(productId) ?? false;
}
