import { getProductById } from '@/lib/api';
import { resolveStore, type StoreId } from '@/types/store';

export interface RequestedCartItem {
  productId: string;
  quantity: number;
}

export interface ValidatedCartItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  liveAnimal?: boolean;
  sample?: boolean;
}

export type ValidateCartItemsResult =
  | { ok: true; items: ValidatedCartItem[]; subtotal: number; containsLiveFish: boolean; containsSample: boolean }
  | { ok: false; status: 400; error: string };

export interface ValidateCartOptions {
  store?: StoreId;
  /** Checkout refuses SAMPLE listings until real prices are supplied. */
  rejectSample?: boolean;
}

/**
 * Server-side source of truth for price/stock — never trust client-supplied
 * prices. Shared by the direct checkout route and the purchase-inquiry
 * submit/approve routes, since stock and price can drift between when a
 * customer submits a cart and when a SuperAdmin later approves it.
 */
export async function validateCartItems(
  requested: RequestedCartItem[],
  options: ValidateCartOptions = {}
): Promise<ValidateCartItemsResult> {
  if (requested.length === 0) {
    return { ok: false, status: 400, error: 'Cart is empty.' };
  }

  const expectedStore = resolveStore(options.store);
  const items: ValidatedCartItem[] = [];
  for (const item of requested) {
    if (!item.productId || !Number.isFinite(item.quantity) || item.quantity <= 0) {
      return { ok: false, status: 400, error: 'Invalid line item.' };
    }

    const product = await getProductById(item.productId);
    if (!product) {
      return { ok: false, status: 400, error: `Product ${item.productId} not found.` };
    }
    if (resolveStore(product.store) !== expectedStore) {
      return { ok: false, status: 400, error: `${product.title} is not sold in this store.` };
    }
    if (options.rejectSample && product.sample) {
      return {
        ok: false,
        status: 400,
        error: `${product.title} is SAMPLE placeholder data and cannot be purchased until real prices are added.`,
      };
    }
    if (product.stock < item.quantity) {
      return { ok: false, status: 400, error: `${product.title} only has ${product.stock} in stock.` };
    }

    items.push({
      productId: product.id,
      title: product.title,
      price: product.price,
      quantity: item.quantity,
      liveAnimal: product.liveAnimal,
      sample: product.sample,
    });
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return {
    ok: true,
    items,
    subtotal,
    containsLiveFish: items.some((item) => item.liveAnimal),
    containsSample: items.some((item) => item.sample),
  };
}
