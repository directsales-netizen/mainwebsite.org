/** Thrown when a write must survive the current process and Redis is not configured. */
export class DurableStoreUnavailable extends Error {
  constructor(store: string) {
    super(`${store} storage is not configured.`);
    this.name = 'DurableStoreUnavailable';
  }
}

/**
 * In-memory fallback is only for local `next dev`. A production process
 * (including `next start`) must not pretend a write landed.
 */
export function memoryFallbackAllowed(): boolean {
  return process.env.NODE_ENV !== 'production';
}
