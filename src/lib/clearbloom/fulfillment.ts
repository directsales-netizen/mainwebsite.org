import { validateLocalDeliveryZip } from '@/lib/clearbloom/deliveryZips';
import { resolveStore, type StoreId } from '@/types/store';

export type FulfillmentType = 'local_delivery' | 'shipping';
export type ShippingOptionId = 'standard' | 'live-overnight';

export const FULFILLMENT_TYPES: FulfillmentType[] = ['local_delivery', 'shipping'];
export const SHIPPING_OPTIONS: ShippingOptionId[] = ['standard', 'live-overnight'];

export const FULFILLMENT_LABELS: Record<FulfillmentType, string> = {
  local_delivery: 'Local delivery',
  shipping: 'Shipping',
};

export const SHIPPING_OPTION_LABELS: Record<ShippingOptionId, string> = {
  standard: 'Standard shipping',
  'live-overnight': 'Live-fish overnight shipping',
};

export const LIVE_FISH_SHIPPING_NOTE =
  'Live fish need insulated, weather-aware shipping. Carrier, schedule, and live-arrival terms are confirmed by the owner before real listings go live. This note is placeholder copy.';

export function isFulfillmentType(value: unknown): value is FulfillmentType {
  return value === 'local_delivery' || value === 'shipping';
}

export function isShippingOptionId(value: unknown): value is ShippingOptionId {
  return value === 'standard' || value === 'live-overnight';
}

export interface FulfillmentInput {
  store?: unknown;
  fulfillmentType?: unknown;
  shippingOption?: unknown;
  zip?: string;
  containsLiveFish: boolean;
}

export type FulfillmentValidation =
  | {
      ok: true;
      store: StoreId;
      fulfillmentType: FulfillmentType;
      shippingOption?: ShippingOptionId;
    }
  | { ok: false; error: string };

/**
 * TechNoir checkout keeps its existing shipping-address path and does not
 * require a fulfillment choice. ClearBloom requires local delivery or
 * shipping; local delivery must match the configurable ZIP list; live fish
 * that ship must use the live-overnight option.
 */
export function validateFulfillment(input: FulfillmentInput): FulfillmentValidation {
  const store = resolveStore(input.store);

  if (store === 'technoir') {
    return { ok: true, store, fulfillmentType: 'shipping', shippingOption: 'standard' };
  }

  if (!isFulfillmentType(input.fulfillmentType)) {
    return { ok: false, error: 'Choose local delivery or shipping.' };
  }

  if (input.fulfillmentType === 'local_delivery') {
    const zipCheck = validateLocalDeliveryZip(input.zip);
    if (!zipCheck.ok) return zipCheck;
    return { ok: true, store, fulfillmentType: 'local_delivery' };
  }

  if (input.containsLiveFish) {
    if (input.shippingOption !== 'live-overnight') {
      return {
        ok: false,
        error: 'Live fish shipments must use live-fish overnight shipping.',
      };
    }
    return { ok: true, store, fulfillmentType: 'shipping', shippingOption: 'live-overnight' };
  }

  const option = isShippingOptionId(input.shippingOption) ? input.shippingOption : 'standard';
  if (option === 'live-overnight') {
    return { ok: true, store, fulfillmentType: 'shipping', shippingOption: 'live-overnight' };
  }
  return { ok: true, store, fulfillmentType: 'shipping', shippingOption: 'standard' };
}
