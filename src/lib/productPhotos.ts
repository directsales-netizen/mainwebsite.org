import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import { PRODUCT_PHOTO_PATH } from '@/lib/productPhotoUrl';

/**
 * Photos uploaded from the admin dashboard. They are stored in Redis next to
 * the products (the dashboard shrinks them first), so no separate file
 * storage has to be set up.
 */

/** Keeps a base64-encoded photo under Upstash's 1 MB request limit. */
export const MAX_PHOTO_BYTES = 600 * 1024;

/** An upload that is never attached to a product is removed after a day. */
const UNATTACHED_TTL_SECONDS = 24 * 60 * 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface StoredPhoto {
  type: string;
  /** Base64. */
  data: string;
}

const memoryPhotos = globalSingleton('productPhotos', () => new Map<string, StoredPhoto>());

const photoKey = (id: string) => `catalog:photo:${id}`;

/** Reads the real format from the file's first bytes; the client's Content-Type is not trusted. */
export function detectPhotoType(bytes: Uint8Array): string | null {
  const startsWith = (signature: number[], offset = 0) => signature.every((byte, i) => bytes[offset + i] === byte);
  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

/** Saves a photo and returns the URL that serves it. */
export async function saveProductPhoto(bytes: Uint8Array, type: string): Promise<string> {
  const id = crypto.randomUUID();
  const photo: StoredPhoto = { type, data: Buffer.from(bytes).toString('base64') };
  if (isRedisConfigured()) {
    await redis.set(photoKey(id), photo, { ex: UNATTACHED_TTL_SECONDS });
  } else if (memoryFallbackAllowed()) {
    memoryPhotos.set(id, photo);
  } else {
    throw new DurableStoreUnavailable('Photo');
  }
  return `${PRODUCT_PHOTO_PATH}${id}`;
}

export async function getProductPhoto(id: string): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> {
  if (!UUID.test(id)) return null;
  const photo = isRedisConfigured() ? await redis.get<StoredPhoto>(photoKey(id)) : memoryPhotos.get(id);
  return photo ? { type: photo.type, bytes: new Uint8Array(Buffer.from(photo.data, 'base64')) } : null;
}

/**
 * Keeps an uploaded photo for good once a product uses it. Returns false if
 * the URL isn't an uploaded photo or the photo no longer exists.
 */
export async function attachProductPhoto(url: string): Promise<boolean> {
  if (!url.startsWith(PRODUCT_PHOTO_PATH)) return false;
  const id = url.slice(PRODUCT_PHOTO_PATH.length);
  if (!UUID.test(id)) return false;
  if (!isRedisConfigured()) return memoryPhotos.has(id);
  // Persist first, so the photo can't expire between the two calls.
  await redis.persist(photoKey(id));
  return (await redis.exists(photoKey(id))) === 1;
}
