import { resolveStore, type StoreId } from '@/types/store';

export { resolveStore, isStoreId, STORE_IDS, STORE_LABELS, type StoreId } from '@/types/store';

export function productBelongsToStore(product: { store?: StoreId }, store: StoreId): boolean {
  return resolveStore(product.store) === store;
}

export function orderBelongsToStore(order: { store?: StoreId }, store: StoreId | 'all'): boolean {
  if (store === 'all') return true;
  return resolveStore(order.store) === store;
}

export function cartStorageKey(store: StoreId): string {
  return store === 'clearbloom' ? 'cb_cart' : 'ptn_cart';
}
