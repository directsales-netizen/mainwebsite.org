import type { FulfillmentType, ShippingOptionId } from '@/lib/clearbloom/fulfillment';

const KEY = 'cb_fulfillment';

export interface ClearBloomFulfillmentChoice {
  fulfillmentType: FulfillmentType;
  shippingOption?: ShippingOptionId;
  zip?: string;
}

export function readFulfillmentChoice(): ClearBloomFulfillmentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ClearBloomFulfillmentChoice) : null;
  } catch {
    return null;
  }
}

export function writeFulfillmentChoice(choice: ClearBloomFulfillmentChoice): void {
  sessionStorage.setItem(KEY, JSON.stringify(choice));
}
