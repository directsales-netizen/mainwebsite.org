export type StoreId = 'technoir' | 'clearbloom';

export const STORE_IDS: StoreId[] = ['technoir', 'clearbloom'];

export const STORE_LABELS: Record<StoreId, string> = {
  technoir: 'Premium TechNoir',
  clearbloom: 'ClearBloom Aquatics',
};

export function isStoreId(value: unknown): value is StoreId {
  return value === 'technoir' || value === 'clearbloom';
}

/** Missing store tags belong to the original TechNoir catalog and orders. */
export function resolveStore(value: unknown): StoreId {
  return value === 'clearbloom' ? 'clearbloom' : 'technoir';
}
