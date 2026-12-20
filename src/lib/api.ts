import type { Product, ProductCategory, ProductFilters, ProductGrade, PublicProduct } from '@/types/product';
import type { Testimonial } from '@/types/testimonial';
import { globalBox, globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import { attachProductPhoto } from '@/lib/productPhotos';
import { REAL_INVENTORY, REAL_INVENTORY_STOCK } from '@/lib/realInventory';

const PAGE_SIZE = 20;

/** Raw catalog record shape — stock is layered on via withStock() below, not stored per-literal. */
type ProductRecord = Omit<Product, 'stock' | 'lowStockThreshold'>;

// Real on-hand inventory only (see src/lib/realInventory.ts). Anything listed
// here can be ordered, so never add placeholder products.
const ALL_PRODUCTS: ProductRecord[] = [...REAL_INVENTORY];

/** Homepage picks, in display order: working units from several categories. */
const FEATURED_PRODUCT_IDS = ['115', '108', '113', '118', '102', '112'];

const DEFAULT_LOW_STOCK_THRESHOLD = 5;

// Admin edits are layered on top of the catalog above and saved in Redis, so
// they survive restarts and are shared by every server instance. Without
// Redis, `next dev` keeps them in memory (globalSingleton, see
// src/lib/globalStore.ts) and production refuses the write.
const STOCK_KEY = 'catalog:stock';
const CREATED_KEY = 'catalog:created';
const OVERRIDES_KEY = 'catalog:overrides';
const THRESHOLDS_KEY = 'catalog:thresholds';
const DELETED_KEY = 'catalog:deleted';
const NEXT_ID_KEY = 'catalog:nextId';
/** Admin-created ids start above every id in the built-in catalog. */
const CREATED_ID_BASE = 1000;
const stockOverrides = globalSingleton('stockOverrides', () => new Map<string, number>(Object.entries(REAL_INVENTORY_STOCK)));
const lowStockThresholdOverrides = globalSingleton('lowStockThresholdOverrides', () => new Map<string, number>());
const productOverrides = globalSingleton('productOverrides', () => new Map<string, Partial<ProductRecord>>());
const createdProducts = globalSingleton('createdProducts', (): ProductRecord[] => []);
const deletedProductIds = globalSingleton('deletedProductIds', () => new Set<string>());
const nextProductIdBox = globalBox('nextProductId', () => 1);

function deriveDefaultStock(record: ProductRecord): number {
  // Deterministic, not random — same product always starts with the same
  // stock across requests/restarts. Inversely related to popularity (hot
  // sellers run lower), which naturally produces some rows under the
  // low-stock threshold for the alert UI to have something to show.
  return Math.max(0, 40 - Math.round(record.popularity * 0.4));
}

async function loadStockMap(): Promise<Map<string, number>> {
  const map = new Map<string, number>(Object.entries(REAL_INVENTORY_STOCK));
  if (isRedisConfigured()) {
    const stored = await redis.hgetall<Record<string, number | string>>(STOCK_KEY);
    if (stored) {
      for (const [id, value] of Object.entries(stored)) {
        const stock = typeof value === 'number' ? value : Number(value);
        if (Number.isFinite(stock)) map.set(id, stock);
      }
    }
    return map;
  }
  for (const [id, stock] of stockOverrides) map.set(id, stock);
  return map;
}

async function writeStock(id: string, stock: number): Promise<void> {
  const value = Math.max(0, stock);
  if (isRedisConfigured()) {
    await redis.hset(STOCK_KEY, { [id]: value });
    return;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Stock');
  }
  stockOverrides.set(id, value);
}

// Seeds the field from the catalog default when it's missing, then
// decrements without going below zero, in one atomic step on the Redis
// server. Upstash runs EVAL over its REST API, so this works the same on
// Vercel and Cloudflare Workers.
const DECREMENT_STOCK_SCRIPT = `
local current = redis.call('HGET', KEYS[1], ARGV[1])
if not current then current = ARGV[3] end
local nextValue = tonumber(current) - tonumber(ARGV[2])
if nextValue < 0 then nextValue = 0 end
redis.call('HSET', KEYS[1], ARGV[1], nextValue)
return nextValue
`;

/**
 * Removes sold units from stock when a paid order is fulfilled. Atomic, so
 * two orders settling at the same moment can't both read the same count and
 * write back a stale value (which would oversell). Returns the new level, or
 * null for an unknown product.
 */
export async function decrementProductStock(id: string, quantity: number): Promise<number | null> {
  const record = await findProductRecord(id);
  if (!record) return null;
  const qty = Math.max(0, Math.floor(quantity));
  const fallback = REAL_INVENTORY_STOCK[id] ?? deriveDefaultStock(record);

  if (isRedisConfigured()) {
    return Number(await redis.eval(DECREMENT_STOCK_SCRIPT, [STOCK_KEY], [id, String(qty), String(fallback)]));
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Stock');
  }
  const next = Math.max(0, (stockOverrides.get(id) ?? fallback) - qty);
  stockOverrides.set(id, next);
  return next;
}

interface Catalog {
  /** Every product that isn't deleted, with admin edits applied. */
  records: ProductRecord[];
  thresholds: Map<string, number>;
}

async function loadCatalog(): Promise<Catalog> {
  let created: ProductRecord[] = createdProducts;
  let overrides: Map<string, Partial<ProductRecord>> = productOverrides;
  let thresholds: Map<string, number> = lowStockThresholdOverrides;
  let deleted: Set<string> = deletedProductIds;

  if (isRedisConfigured()) {
    const [storedCreated, storedOverrides, storedThresholds, storedDeleted] = await Promise.all([
      redis.hgetall<Record<string, ProductRecord>>(CREATED_KEY),
      redis.hgetall<Record<string, Partial<ProductRecord>>>(OVERRIDES_KEY),
      redis.hgetall<Record<string, number>>(THRESHOLDS_KEY),
      redis.smembers<(string | number)[]>(DELETED_KEY),
    ]);
    created = Object.values(storedCreated ?? {}).sort((a, b) => Number(a.id) - Number(b.id));
    overrides = new Map(Object.entries(storedOverrides ?? {}));
    thresholds = new Map(Object.entries(storedThresholds ?? {}).map(([id, value]) => [id, Number(value)]));
    // Redis returns numeric-looking members as numbers.
    deleted = new Set(storedDeleted.map(String));
  }

  const records = [...ALL_PRODUCTS, ...created]
    .filter((record) => !deleted.has(record.id))
    .map((record) => ({ ...record, ...overrides.get(record.id) }));
  return { records, thresholds };
}

async function findProductRecord(id: string): Promise<ProductRecord | null> {
  return (await loadCatalog()).records.find((record) => record.id === id) ?? null;
}

/** Call before any catalog write, so production never pretends one was saved. */
function assertCatalogWritable(): void {
  if (!isRedisConfigured() && !memoryFallbackAllowed()) throw new DurableStoreUnavailable('Product');
}

async function writeLowStockThreshold(id: string, threshold: number): Promise<void> {
  if (isRedisConfigured()) await redis.hset(THRESHOLDS_KEY, { [id]: threshold });
  else lowStockThresholdOverrides.set(id, threshold);
}

function withStock(record: ProductRecord, stocks: Map<string, number>, thresholds: Map<string, number>): Product {
  return {
    ...record,
    stock: stocks.get(record.id) ?? deriveDefaultStock(record),
    lowStockThreshold: thresholds.get(record.id) ?? DEFAULT_LOW_STOCK_THRESHOLD,
  };
}

/**
 * Public projection — strips the exact stock count and threshold down to a
 * coarse availability badge. Inventory levels are an internal signal (a
 * competitor or scraper could otherwise infer sell-through rates); customers
 * only need to know whether they can buy it.
 */
function toPublicProduct(product: Product): PublicProduct {
  const { stock, lowStockThreshold, ...rest } = product;
  const availability: PublicProduct['availability'] =
    stock <= 0 ? 'out-of-stock' : stock <= lowStockThreshold ? 'low-stock' : 'in-stock';
  return { ...rest, availability };
}

// Starts empty: only add reviews from real customers (admin → Content). The
// homepage section stays hidden until there is at least one.
const TESTIMONIALS = globalSingleton('testimonials', (): Testimonial[] => []);

export async function getFeaturedProducts(): Promise<PublicProduct[]> {
  const [{ records, thresholds }, stocks] = await Promise.all([loadCatalog(), loadStockMap()]);
  return FEATURED_PRODUCT_IDS.map((id) => records.find((record) => record.id === id))
    .filter((record): record is ProductRecord => record !== undefined)
    .map((record) => withStock(record, stocks, thresholds))
    .map(toPublicProduct);
}

export async function getTestimonials(): Promise<Testimonial[]> {
  return TESTIMONIALS;
}

const nextTestimonialIdBox = globalBox('nextTestimonialId', () => 1000);

export async function addTestimonialRecord(input: Omit<Testimonial, 'id'>): Promise<Testimonial> {
  const testimonial: Testimonial = { id: String(nextTestimonialIdBox.current++), ...input };
  TESTIMONIALS.push(testimonial);
  return testimonial;
}

export async function updateTestimonialRecord(id: string, patch: Partial<Omit<Testimonial, 'id'>>): Promise<Testimonial | null> {
  const testimonial = TESTIMONIALS.find((t) => t.id === id);
  if (!testimonial) return null;
  Object.assign(testimonial, patch);
  return testimonial;
}

export async function deleteTestimonialRecord(id: string): Promise<boolean> {
  const index = TESTIMONIALS.findIndex((t) => t.id === id);
  if (index === -1) return false;
  TESTIMONIALS.splice(index, 1);
  return true;
}

export async function getProducts(filters: ProductFilters = {}): Promise<{
  products: PublicProduct[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const {
    category,
    grade,
    priceMin,
    priceMax,
    discounted,
    search,
    sort = 'newest',
    page: requestedPage,
  } = filters;

  const [{ records, thresholds }, stocks] = await Promise.all([loadCatalog(), loadStockMap()]);
  let results = records;

  if (category) results = results.filter((product) => product.category === category);
  if (grade) results = results.filter((product) => product.grade === grade);
  if (priceMin !== undefined) results = results.filter((product) => product.price >= priceMin);
  if (priceMax !== undefined) results = results.filter((product) => product.price <= priceMax);
  if (discounted) {
    results = results.filter(
      (product) => product.originalPrice !== undefined && product.originalPrice > product.price
    );
  }
  if (search) {
    const query = search.trim().toLowerCase();
    if (query) {
      results = results.filter((product) => product.title.toLowerCase().includes(query));
    }
  }

  const sorted = [...results].sort((a, b) => {
    switch (sort) {
      case 'price-asc':
        return a.price - b.price;
      case 'price-desc':
        return b.price - a.price;
      case 'popular':
        return b.popularity - a.popularity;
      case 'newest':
      default:
        return b.dateAdded.localeCompare(a.dateAdded);
    }
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(requestedPage ?? 1, 1), totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const products = sorted.slice(start, start + PAGE_SIZE).map((record) => withStock(record, stocks, thresholds)).map(toPublicProduct);

  return { products, total, page, pageSize: PAGE_SIZE, totalPages };
}

// --- Admin: inventory management -------------------------------------------

export interface ProductInput {
  title: string;
  category: ProductCategory;
  grade: ProductGrade;
  price: number;
  originalPrice?: number;
  stock: number;
  lowStockThreshold?: number;
  /** A URL returned by /api/admin/product-photos. */
  imageUrl?: string;
}

/** Thrown when a product is saved with a photo that isn't an existing upload. */
export class InvalidProductPhoto extends Error {
  constructor() {
    super('That photo is no longer available. Please upload it again.');
    this.name = 'InvalidProductPhoto';
  }
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Server-only — returns the real `stock` count, never routed back to the
 * client verbatim. This is what the checkout-session route uses to
 * re-derive authoritative price/stock instead of trusting the request body.
 */
export async function getProductById(id: string): Promise<Product | null> {
  const [{ records, thresholds }, stocks] = await Promise.all([loadCatalog(), loadStockMap()]);
  const record = records.find((p) => p.id === id);
  return record ? withStock(record, stocks, thresholds) : null;
}

export async function getAllProductsAdmin(): Promise<Product[]> {
  const [{ records, thresholds }, stocks] = await Promise.all([loadCatalog(), loadStockMap()]);
  return records.map((record) => withStock(record, stocks, thresholds));
}

export async function getLowStockProducts(): Promise<Product[]> {
  return (await getAllProductsAdmin()).filter((product) => product.stock <= product.lowStockThreshold);
}

export async function createProduct(input: ProductInput): Promise<Product> {
  assertCatalogWritable();
  if (input.imageUrl !== undefined && !(await attachProductPhoto(input.imageUrl))) throw new InvalidProductPhoto();
  const sequence = isRedisConfigured() ? await redis.incr(NEXT_ID_KEY) : nextProductIdBox.current++;
  const id = String(CREATED_ID_BASE + sequence);
  const record: ProductRecord = {
    id,
    slug: `${slugify(input.title)}-${id}`,
    title: input.title,
    category: input.category,
    grade: input.grade,
    price: input.price,
    originalPrice: input.originalPrice,
    imageAlt: input.title,
    imageUrl: input.imageUrl,
    imageColor: 'from-accent-primary/30 to-bg-tertiary',
    dateAdded: new Date().toISOString().slice(0, 10),
    popularity: 0,
  };
  // Stock and threshold first: the product only becomes visible once both are saved.
  await writeStock(id, input.stock);
  if (input.lowStockThreshold !== undefined) await writeLowStockThreshold(id, input.lowStockThreshold);
  if (isRedisConfigured()) await redis.hset(CREATED_KEY, { [id]: record });
  else createdProducts.push(record);
  return {
    ...record,
    stock: Math.max(0, input.stock),
    lowStockThreshold: input.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
  };
}

/** The fields an admin edit may change; anything else in the request is ignored. */
const EDITABLE_FIELDS = ['title', 'category', 'grade', 'price', 'originalPrice'] as const;

export async function updateProduct(id: string, patch: Partial<ProductInput>): Promise<Product | null> {
  assertCatalogWritable();
  const record = await findProductRecord(id);
  if (!record) return null;

  const edits: Partial<ProductRecord> = Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => patch[field] !== undefined).map((field) => [field, patch[field]])
  );
  if (patch.imageUrl !== undefined && patch.imageUrl !== record.imageUrl) {
    if (!(await attachProductPhoto(patch.imageUrl))) throw new InvalidProductPhoto();
    edits.imageUrl = patch.imageUrl;
    edits.imageAlt = edits.title ?? record.title;
  }
  if (Object.keys(edits).length > 0) {
    if (isRedisConfigured()) {
      const current = await redis.hget<Partial<ProductRecord>>(OVERRIDES_KEY, id);
      await redis.hset(OVERRIDES_KEY, { [id]: { ...current, ...edits } });
    } else {
      productOverrides.set(id, { ...productOverrides.get(id), ...edits });
    }
  }
  if (patch.stock !== undefined) await writeStock(id, patch.stock);
  if (patch.lowStockThreshold !== undefined) await writeLowStockThreshold(id, patch.lowStockThreshold);

  return getProductById(id);
}

export async function updateProductStock(id: string, stock: number): Promise<Product | null> {
  if (!(await findProductRecord(id))) return null;
  await writeStock(id, stock);
  return getProductById(id);
}

export async function deleteProduct(id: string): Promise<boolean> {
  assertCatalogWritable();
  if (!(await findProductRecord(id))) return false;

  // Products are hidden rather than erased, so past orders keep a valid id
  // and built-in catalog rows can be removed the same way as created ones.
  if (isRedisConfigured()) await redis.sadd(DELETED_KEY, id);
  else deletedProductIds.add(id);
  return true;
}
