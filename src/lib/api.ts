import type { Product, ProductCategory, ProductFilters, ProductGrade, PublicProduct } from '@/types/product';
import type { Testimonial } from '@/types/testimonial';
import { globalBox, globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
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

// Stock is layered on top of the raw catalog rather than stored per-literal,
// so admin edits (create/update/delete/adjust stock) mutate these two stores
// without needing to touch the catalog rows above. Resets on server
// restart, same accepted limitation as the rest of this app's mock data.
// Stored via globalSingleton/globalBox (see src/lib/globalStore.ts) so
// admin API route writes are visible to page reads within the same process.
const STOCK_KEY = 'catalog:stock';
const stockOverrides = globalSingleton('stockOverrides', () => new Map<string, number>(Object.entries(REAL_INVENTORY_STOCK)));
const lowStockThresholdOverrides = globalSingleton('lowStockThresholdOverrides', () => new Map<string, number>());
const productOverrides = globalSingleton('productOverrides', () => new Map<string, Partial<ProductRecord>>());
const createdProducts = globalSingleton('createdProducts', (): ProductRecord[] => []);
const deletedProductIds = globalSingleton('deletedProductIds', () => new Set<string>());
const nextProductIdBox = globalBox('nextProductId', () => 1000);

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

function withStock(record: ProductRecord, stocks: Map<string, number>): Product {
  const overrides = productOverrides.get(record.id);
  const merged = overrides ? { ...record, ...overrides } : record;
  return {
    ...merged,
    stock: stocks.get(record.id) ?? deriveDefaultStock(record),
    lowStockThreshold: lowStockThresholdOverrides.get(record.id) ?? DEFAULT_LOW_STOCK_THRESHOLD,
  };
}

function allRecords(): ProductRecord[] {
  return [...ALL_PRODUCTS, ...createdProducts].filter((record) => !deletedProductIds.has(record.id));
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
  const stocks = await loadStockMap();
  const records = allRecords();
  return FEATURED_PRODUCT_IDS.map((id) => records.find((record) => record.id === id))
    .filter((record): record is ProductRecord => record !== undefined)
    .map((record) => withStock(record, stocks))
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

  let results = allRecords();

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
  const stocks = await loadStockMap();
  const products = sorted.slice(start, start + PAGE_SIZE).map((record) => withStock(record, stocks)).map(toPublicProduct);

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
  const record = allRecords().find((p) => p.id === id);
  if (!record) return null;
  return withStock(record, await loadStockMap());
}

export async function getAllProductsAdmin(): Promise<Product[]> {
  const stocks = await loadStockMap();
  return allRecords().map((record) => withStock(record, stocks));
}

export async function getLowStockProducts(): Promise<Product[]> {
  const stocks = await loadStockMap();
  return allRecords()
    .map((record) => withStock(record, stocks))
    .filter((product) => product.stock <= product.lowStockThreshold);
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const id = String(nextProductIdBox.current++);
  const record: ProductRecord = {
    id,
    slug: `${slugify(input.title)}-${id}`,
    title: input.title,
    category: input.category,
    grade: input.grade,
    price: input.price,
    originalPrice: input.originalPrice,
    imageAlt: input.title,
    imageColor: 'from-accent-primary/30 to-bg-tertiary',
    dateAdded: new Date().toISOString().slice(0, 10),
    popularity: 0,
  };
  await writeStock(id, input.stock);
  createdProducts.push(record);
  if (input.lowStockThreshold !== undefined) lowStockThresholdOverrides.set(id, input.lowStockThreshold);
  return withStock(record, await loadStockMap());
}

export async function updateProduct(id: string, patch: Partial<ProductInput>): Promise<Product | null> {
  const record = allRecords().find((p) => p.id === id);
  if (!record) return null;

  const { stock, lowStockThreshold, ...rest } = patch;
  if (stock !== undefined) await writeStock(id, stock);
  if (Object.keys(rest).length > 0) {
    productOverrides.set(id, { ...productOverrides.get(id), ...rest });
  }
  if (lowStockThreshold !== undefined) lowStockThresholdOverrides.set(id, lowStockThreshold);

  return withStock({ ...record, ...productOverrides.get(id) }, await loadStockMap());
}

export async function updateProductStock(id: string, stock: number): Promise<Product | null> {
  const record = allRecords().find((p) => p.id === id);
  if (!record) return null;
  await writeStock(id, stock);
  return withStock({ ...record, ...productOverrides.get(id) }, await loadStockMap());
}

export async function deleteProduct(id: string): Promise<boolean> {
  const exists = [...ALL_PRODUCTS, ...createdProducts].some((p) => p.id === id);
  if (!exists) return false;

  // Original catalog rows are never spliced out of ALL_PRODUCTS (keeps
  // the storefront dataset's ids/order intact); deletion is tracked via a
  // filter set instead, applied by allRecords()/getFeaturedProducts() so a
  // deleted product genuinely disappears everywhere, not just zeroed out.
  deletedProductIds.add(id);
  return true;
}
