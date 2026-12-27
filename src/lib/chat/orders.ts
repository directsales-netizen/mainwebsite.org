import type { OrderSummary } from '@/types/chat';
import type { AdminOrderSummary, PaymentProvider, ShippingAddress, ReturnStatus, WarrantyStatus } from '@/types/admin';
import type { ReviewStatus, RiskLevel } from '@/types/fraud';
import { resolveStore, type StoreId } from '@/types/store';
import type { FulfillmentType, ShippingOptionId } from '@/lib/clearbloom/fulfillment';
import { globalSingleton, globalBox } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import {
  getCheckoutD1,
  d1AllocateOrderId,
  d1SaveOrder,
  d1GetOrder,
  d1FindOrderByProviderReference,
  d1ListOrders,
} from '@/lib/checkout/d1CheckoutStore';
// Re-exported for existing importers (e.g. the CSV export route) — canonical implementation now lives alongside the other order label/derivation helpers.
export { getPaymentStatus } from '@/lib/admin/orderLabels';

// Placeholder order data until a real orders/checkout backend exists —
// see src/lib/api.ts for the same in-memory-array pattern. Stored via
// globalSingleton (see src/lib/globalStore.ts) so admin API route writes
// are visible to page reads within the same server process.
export interface OrderRecord extends OrderSummary {
  email: string;
  /** Undefined for the seeded placeholder rows below — real orders always carry it (needed to re-run rewards/CRM if fulfillment is deferred behind a fraud hold). */
  name?: string;
  shippingAddress: ShippingAddress;
  /** Which payment rail fulfilled this order, and the id a refund is issued against — undefined for the seeded placeholder rows below. */
  paymentProvider?: PaymentProvider;
  providerReference?: string;
  refundedAmount?: number;
  reviewStatus: ReviewStatus;
  riskScore?: number;
  riskLevel?: RiskLevel;
  riskReasons?: string[];
  clientIp?: string;
  /** Set only when this order originated from an approved purchase inquiry — converted only once fulfillment actually runs (immediately, or later via the fraud-hold approval). */
  sourceInquiryId?: string;
  /** Captured verbatim from the checkout Order Notes field — customer-authored, read-only from the admin side. */
  customerNotes?: string;
  /** Admin-only, never shown to the customer. */
  internalNotes?: string;
  returnStatus: ReturnStatus;
  warrantyStatus: WarrantyStatus;
  /** Set after stock/rewards/email side effects run, so a webhook retry does not run them twice. */
  sideEffectsApplied?: boolean;
  store?: StoreId;
  fulfillmentType?: FulfillmentType;
  shippingOption?: ShippingOptionId;
  containsLiveFish?: boolean;
}

function toAdminSummary(order: OrderRecord): AdminOrderSummary {
  return {
    id: order.id,
    email: order.email,
    status: order.status,
    items: order.items,
    placedDate: order.placedDate,
    estimatedDelivery: order.estimatedDelivery,
    trackingNumber: order.trackingNumber,
    carrier: order.carrier,
    shippingAddress: order.shippingAddress,
    paymentProvider: order.paymentProvider,
    providerReference: order.providerReference,
    refundedAmount: order.refundedAmount,
    reviewStatus: order.reviewStatus,
    riskScore: order.riskScore,
    riskLevel: order.riskLevel,
    riskReasons: order.riskReasons,
    clientIp: order.clientIp,
    customerNotes: order.customerNotes,
    internalNotes: order.internalNotes,
    returnStatus: order.returnStatus,
    warrantyStatus: order.warrantyStatus,
    store: resolveStore(order.store),
    fulfillmentType: order.fulfillmentType ?? 'shipping',
    shippingOption: order.shippingOption,
    containsLiveFish: order.containsLiveFish,
  };
}

const SEED_ORDERS: Omit<OrderRecord, 'reviewStatus' | 'returnStatus' | 'warrantyStatus'>[] = [
  {
    id: 'PTN-48213',
    email: 'jordan.lee@example.com',
    shippingAddress: { line1: '100 Congress Ave', city: 'Austin', state: 'TX', zip: '78701' },
    status: 'shipped',
    items: [{ title: 'MacBook Pro 14" M2', price: 1449 }],
    placedDate: '2026-06-28',
    estimatedDelivery: '2026-07-08',
    trackingNumber: '1Z999AA10123456784',
    carrier: 'UPS',
  },
  {
    id: 'PTN-48310',
    email: 'devon.k@example.com',
    shippingAddress: { line1: '200 SW Market St', city: 'Portland', state: 'OR', zip: '97201' },
    status: 'delivered',
    items: [{ title: 'iPhone 14 Pro', price: 649 }],
    placedDate: '2026-06-20',
    estimatedDelivery: '2026-06-25',
    trackingNumber: '9400111899223197428170',
    carrier: 'USPS',
  },
  {
    id: 'PTN-48455',
    email: 'priya.r@example.com',
    shippingAddress: { line1: '300 N Michigan Ave', city: 'Chicago', state: 'IL', zip: '60601' },
    status: 'processing',
    store: 'technoir',
    fulfillmentType: 'shipping',
    items: [{ title: 'iPad Air (5th Gen)', price: 429 }],
    placedDate: '2026-07-05',
    estimatedDelivery: '2026-07-12',
  },
  {
    id: 'PTN-48501',
    email: 'sam.t@example.com',
    shippingAddress: { line1: '400 5th Ave', city: 'New York', state: 'NY', zip: '10001' },
    status: 'out-for-delivery',
    items: [
      { title: 'MacBook Air M2', price: 899 },
      { title: 'Apple Magic Keyboard', price: 275 },
    ],
    placedDate: '2026-07-01',
    estimatedDelivery: '2026-07-07',
    trackingNumber: '772819200145',
    carrier: 'FedEx',
  },
  {
    id: 'CB-SAMPLE-1001',
    email: 'sample.clearbloom@example.com',
    name: 'SAMPLE ClearBloom order',
    shippingAddress: { line1: 'SAMPLE address', city: 'Hialeah', state: 'FL', zip: '33010' },
    status: 'processing',
    store: 'clearbloom',
    fulfillmentType: 'local_delivery',
    containsLiveFish: true,
    items: [{ title: 'SAMPLE — Betta, male, single (placeholder)', price: 0, quantity: 1, productId: 'cb-fish-betta-male' }],
    placedDate: '2026-12-20',
    estimatedDelivery: '2026-12-22',
    customerNotes: 'SAMPLE order for the shipping dashboard. Not a real customer purchase.',
  },
  {
    id: 'CB-SAMPLE-1002',
    email: 'sample.clearbloom@example.com',
    name: 'SAMPLE ClearBloom order',
    shippingAddress: { line1: 'SAMPLE address', city: 'Miami', state: 'FL', zip: '33130' },
    status: 'out-for-delivery',
    store: 'clearbloom',
    fulfillmentType: 'local_delivery',
    containsLiveFish: false,
    items: [{ title: 'SAMPLE — Amazon sword (placeholder)', price: 0, quantity: 1, productId: 'cb-plant-amazon-sword' }],
    placedDate: '2026-12-21',
    estimatedDelivery: '2026-12-22',
    customerNotes: 'SAMPLE order for the shipping dashboard. Not a real customer purchase.',
  },
  {
    id: 'CB-SAMPLE-1003',
    email: 'sample.clearbloom@example.com',
    name: 'SAMPLE ClearBloom order',
    shippingAddress: { line1: 'SAMPLE address', city: 'Orlando', state: 'FL', zip: '32801' },
    status: 'shipped',
    store: 'clearbloom',
    fulfillmentType: 'shipping',
    shippingOption: 'live-overnight',
    containsLiveFish: true,
    items: [{ title: 'SAMPLE — Guppy, male, single (placeholder)', price: 0, quantity: 1, productId: 'cb-fish-guppy-male' }],
    placedDate: '2026-12-18',
    estimatedDelivery: '2026-12-20',
    trackingNumber: 'SAMPLE-TRACKING',
    carrier: 'SAMPLE carrier',
    customerNotes: 'SAMPLE order for the shipping dashboard. Not a real customer purchase.',
  },
  {
    id: 'CB-SAMPLE-1004',
    email: 'sample.clearbloom@example.com',
    name: 'SAMPLE ClearBloom order',
    shippingAddress: { line1: 'SAMPLE address', city: 'Tampa', state: 'FL', zip: '33602' },
    status: 'delivered',
    store: 'clearbloom',
    fulfillmentType: 'shipping',
    shippingOption: 'standard',
    containsLiveFish: false,
    items: [{ title: 'SAMPLE — Driftwood decoration (placeholder)', price: 0, quantity: 1, productId: 'cb-decor-driftwood' }],
    placedDate: '2026-12-10',
    estimatedDelivery: '2026-12-16',
    trackingNumber: 'SAMPLE-TRACKING-2',
    carrier: 'SAMPLE carrier',
    customerNotes: 'SAMPLE order for the shipping dashboard. Not a real customer purchase.',
  },
];

function seedOrders(): OrderRecord[] {
  return SEED_ORDERS.map((order) => ({ ...order, reviewStatus: 'none', returnStatus: 'none', warrantyStatus: 'none' }));
}

const MOCK_ORDERS = globalSingleton('orders', (): OrderRecord[] => seedOrders());
const nextOrderIdBox = globalBox('nextRealOrderId', () => 48600);

const ORDER_INDEX = 'orders:index';
function orderKey(id: string): string {
  return `orders:item:${id}`;
}
function orderEmailKey(email: string): string {
  return `orders:by-email:${email.trim().toLowerCase()}`;
}
function orderProviderKey(providerReference: string): string {
  return `orders:by-provider:${providerReference}`;
}

async function allocateOrderId(store: StoreId = 'technoir'): Promise<string> {
  const prefix = store === 'clearbloom' ? 'CB' : 'PTN';
  if (!isRedisConfigured()) {
    const d1 = await getCheckoutD1();
    if (d1) {
      const allocated = await d1AllocateOrderId(d1);
      return store === 'clearbloom' ? allocated.replace(/^PTN-/, 'CB-') : allocated;
    }
  }
  if (isRedisConfigured()) {
    await redis.set('orders:nextId', 48599, { nx: true });
    const n = await redis.incr('orders:nextId');
    return `${prefix}-${n}`;
  }
  return `${prefix}-${nextOrderIdBox.current++}`;
}

async function readStoredOrders(): Promise<OrderRecord[]> {
  if (!isRedisConfigured()) {
    const d1 = await getCheckoutD1();
    if (d1) return d1ListOrders<OrderRecord>(d1);
    return MOCK_ORDERS.map((order) => ({ ...order }));
  }
  const ids = await redis.lrange<string>(ORDER_INDEX, 0, -1);
  if (ids.length === 0) return [];
  const items = await redis.mget<(OrderRecord | null)[]>(...ids.map(orderKey));
  return items.filter((order): order is OrderRecord => order !== null);
}

/** Seeds stay visible for the demo lookup. Redis (or the dev memory list) overlays them. */
async function allOrders(): Promise<OrderRecord[]> {
  const byId = new Map<string, OrderRecord>();
  for (const order of seedOrders()) byId.set(order.id, order);
  for (const order of await readStoredOrders()) byId.set(order.id, order);
  return [...byId.values()];
}

async function getRecord(id: string): Promise<OrderRecord | null> {
  if (isRedisConfigured()) {
    const stored = await redis.get<OrderRecord>(orderKey(id));
    if (stored) return stored;
  } else {
    const d1 = await getCheckoutD1();
    if (d1) {
      const stored = await d1GetOrder<OrderRecord>(d1, id);
      if (stored) return stored;
    } else {
      const memory = MOCK_ORDERS.find((order) => order.id === id);
      if (memory) return memory;
    }
  }
  return seedOrders().find((order) => order.id === id) ?? null;
}

async function saveOrder(order: OrderRecord): Promise<void> {
  if (isRedisConfigured()) {
    const existed = Boolean(await redis.exists(orderKey(order.id)));
    await redis.set(orderKey(order.id), order);
    if (!existed) {
      await redis.lpush(ORDER_INDEX, order.id);
      await redis.lpush(orderEmailKey(order.email), order.id);
    }
    if (order.providerReference) {
      await redis.set(orderProviderKey(order.providerReference), order.id);
    }
    return;
  }
  const d1 = await getCheckoutD1();
  if (d1) {
    await d1SaveOrder(d1, order);
    return;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Orders');
  }
  const index = MOCK_ORDERS.findIndex((existing) => existing.id === order.id);
  if (index === -1) MOCK_ORDERS.push(order);
  else MOCK_ORDERS[index] = order;
}

async function findRecordByProvider(providerReference: string): Promise<OrderRecord | null> {
  if (isRedisConfigured()) {
    const id = await redis.get<string>(orderProviderKey(providerReference));
    if (id) return getRecord(id);
  } else {
    const d1 = await getCheckoutD1();
    if (d1) {
      const stored = await d1FindOrderByProviderReference<OrderRecord>(d1, providerReference);
      if (stored) return stored;
    }
  }
  const orders = await allOrders();
  return orders.find((order) => order.providerReference === providerReference) ?? null;
}

function toCustomerSummary(order: OrderRecord): OrderSummary {
  return {
    id: order.id,
    status: order.status,
    items: order.items,
    placedDate: order.placedDate,
    estimatedDelivery: order.estimatedDelivery,
    trackingNumber: order.trackingNumber,
    carrier: order.carrier,
    store: resolveStore(order.store),
    fulfillmentType: order.fulfillmentType ?? 'shipping',
    shippingOption: order.shippingOption,
    containsLiveFish: order.containsLiveFish,
  };
}

/** Called only from a verified, paid-payment webhook/capture handler (Stripe or PayPal) — never from a client-side redirect. */
export async function createOrder(input: {
  email: string;
  name?: string;
  shippingAddress: ShippingAddress;
  items: { title: string; price: number; quantity: number; productId: string }[];
  paymentProvider?: PaymentProvider;
  providerReference?: string;
  reviewStatus?: ReviewStatus;
  riskScore?: number;
  riskLevel?: RiskLevel;
  riskReasons?: string[];
  clientIp?: string;
  sourceInquiryId?: string;
  customerNotes?: string;
  store?: StoreId;
  fulfillmentType?: FulfillmentType;
  shippingOption?: ShippingOptionId;
  containsLiveFish?: boolean;
}): Promise<OrderSummary & { alreadyExisted: boolean }> {
  if (input.providerReference) {
    const existing = await findRecordByProvider(input.providerReference);
    if (existing) return { ...toCustomerSummary(existing), alreadyExisted: true };
  }

  const placed = new Date();
  const estimated = new Date(placed);
  estimated.setDate(estimated.getDate() + 7);

  const store = resolveStore(input.store);
  const record: OrderRecord = {
    id: await allocateOrderId(store),
    email: input.email,
    name: input.name,
    shippingAddress: input.shippingAddress,
    status: 'processing',
    items: input.items,
    placedDate: placed.toISOString().slice(0, 10),
    estimatedDelivery: estimated.toISOString().slice(0, 10),
    paymentProvider: input.paymentProvider,
    providerReference: input.providerReference,
    reviewStatus: input.reviewStatus ?? 'none',
    riskScore: input.riskScore,
    riskLevel: input.riskLevel,
    riskReasons: input.riskReasons,
    clientIp: input.clientIp,
    sourceInquiryId: input.sourceInquiryId,
    customerNotes: input.customerNotes,
    returnStatus: 'none',
    warrantyStatus: 'none',
    store,
    fulfillmentType: input.fulfillmentType ?? 'shipping',
    shippingOption: input.shippingOption,
    containsLiveFish: input.containsLiveFish,
  };
  await saveOrder(record);
  return { ...toCustomerSummary(record), alreadyExisted: false };
}

export async function orderSideEffectsApplied(id: string): Promise<boolean> {
  const order = await getRecord(id);
  return Boolean(order?.sideEffectsApplied);
}

export async function markSideEffectsApplied(id: string): Promise<void> {
  const order = await getRecord(id);
  if (!order || order.sideEffectsApplied) return;
  if (!isRedisConfigured()) {
    // A seeded placeholder row is not a real order; never write it into D1.
    const d1 = await getCheckoutD1();
    if (d1 && !(await d1GetOrder<OrderRecord>(d1, id))) return;
  }
  order.sideEffectsApplied = true;
  await saveOrder(order);
}

export async function lookupOrder(orderId: string, secondaryId: string): Promise<OrderSummary | null> {
  const normalizedId = orderId.trim().toUpperCase();
  const normalizedSecondary = secondaryId.trim().toLowerCase();
  const orders = await allOrders();

  const order = orders.find(
    (record) =>
      record.id.toUpperCase() === normalizedId &&
      (record.email.toLowerCase() === normalizedSecondary || record.shippingAddress.zip === secondaryId.trim())
  );

  return order ? toCustomerSummary(order) : null;
}

export async function getOrdersByEmail(email: string): Promise<OrderSummary[]> {
  const normalized = email.trim().toLowerCase();
  const orders = await allOrders();
  return orders
    .filter((record) => record.email.toLowerCase() === normalized)
    .map(toCustomerSummary)
    .sort((a, b) => b.placedDate.localeCompare(a.placedDate));
}

/** Admin-only — the only call sites are the admin Orders pages, so this is the one place provider/refund/risk internals are exposed. */
export async function getAllOrders(): Promise<AdminOrderSummary[]> {
  const orders = await allOrders();
  return orders.map(toAdminSummary).sort((a, b) => b.placedDate.localeCompare(a.placedDate));
}

/** Full record (admin-only) for the order detail page — includes fields (customerNotes, internalNotes, full address) not needed by the list view. */
export async function getOrderById(id: string): Promise<AdminOrderSummary | null> {
  const order = await getRecord(id);
  return order ? toAdminSummary(order) : null;
}

/**
 * A customer may only ever see their own order — every customer-facing
 * route (invoice/receipt downloads, return/refund/warranty/support
 * requests) calls this rather than getOrderById, so a customer can never
 * enumerate or read another customer's order by guessing an id.
 */
export async function getOrderForCustomer(id: string, email: string): Promise<AdminOrderSummary | null> {
  const normalized = email.trim().toLowerCase();
  const order = await getRecord(id);
  if (!order || order.email.toLowerCase() !== normalized) return null;
  return toAdminSummary(order);
}

/** The Fraud Dashboard's review queue — orders held (fulfillment withheld) or merely flagged (fulfilled, just visible for awareness). */
export async function getReviewQueue(): Promise<AdminOrderSummary[]> {
  const orders = await allOrders();
  return orders
    .filter((record) => record.reviewStatus === 'held' || record.reviewStatus === 'flagged')
    .map(toAdminSummary)
    .sort((a, b) => b.placedDate.localeCompare(a.placedDate));
}

/** Finds a held order by id — used by the approve/reject fraud routes to run the deferred fulfillment side effects or confirm eligibility for a refund. */
export async function getHeldOrder(id: string): Promise<OrderRecord | null> {
  const order = await getRecord(id);
  if (!order || order.reviewStatus !== 'held') return null;
  return order;
}

async function updateRecord(id: string, mutate: (order: OrderRecord) => void): Promise<OrderRecord | null> {
  const order = await getRecord(id);
  if (!order) return null;
  if (!isRedisConfigured() && !memoryFallbackAllowed() && !(await getCheckoutD1())) {
    throw new DurableStoreUnavailable('Orders');
  }
  mutate(order);
  await saveOrder(order);
  return order;
}

export async function setReviewStatus(id: string, reviewStatus: ReviewStatus): Promise<AdminOrderSummary | null> {
  const order = await updateRecord(id, (record) => {
    record.reviewStatus = reviewStatus;
  });
  return order ? toAdminSummary(order) : null;
}

/** Used by the PayPal webhook to reconcile a refund issued directly from PayPal's own dashboard (not through our admin refund route) back to the order it belongs to. */
export async function findOrderByProviderReference(providerReference: string): Promise<AdminOrderSummary | null> {
  const order = await findRecordByProvider(providerReference);
  return order ? toAdminSummary(order) : null;
}

/** Records a refund already issued against the provider (Stripe/PayPal) — this does not call any payment API itself, see src/lib/admin/refunds.ts. */
export async function recordRefund(id: string, amountCents: number): Promise<AdminOrderSummary | null> {
  const order = await updateRecord(id, (record) => {
    record.refundedAmount = (record.refundedAmount ?? 0) + amountCents;
  });
  return order ? toAdminSummary(order) : null;
}

/** Admin-only (see getAllOrders) — returns the admin shape so OrdersClient's row state keeps its provider/refund fields after a status change. */
export async function updateOrderStatus(id: string, status: OrderSummary['status']): Promise<AdminOrderSummary | null> {
  const order = await updateRecord(id, (record) => {
    record.status = status;
  });
  return order ? toAdminSummary(order) : null;
}

export async function updateOrderNotes(id: string, patch: { internalNotes?: string }): Promise<AdminOrderSummary | null> {
  const order = await updateRecord(id, (record) => {
    if (patch.internalNotes !== undefined) record.internalNotes = patch.internalNotes;
  });
  return order ? toAdminSummary(order) : null;
}

export type ShipOrderResult = { ok: true; order: AdminOrderSummary } | { ok: false; error: string };

export async function shipOrder(id: string, input: { trackingNumber: string; carrier: string }): Promise<ShipOrderResult> {
  const current = await getRecord(id);
  if (!current) return { ok: false, error: 'Order not found.' };
  if (current.status === 'cancelled') return { ok: false, error: 'This order is cancelled and cannot be shipped.' };

  const order = await updateRecord(id, (record) => {
    record.status = 'shipped';
    record.trackingNumber = input.trackingNumber;
    record.carrier = input.carrier;
  });
  if (!order) return { ok: false, error: 'Order not found.' };
  return { ok: true, order: toAdminSummary(order) };
}

export type CancelOrderResult = { ok: true; order: AdminOrderSummary } | { ok: false; error: string };

/** Only cancellable before it ships — once shipped, use a return instead. Does not itself call any refund API; the caller (src/app/api/admin/orders/[id]/cancel/route.ts) issues the refund first. */
export async function cancelOrder(id: string): Promise<CancelOrderResult> {
  const current = await getRecord(id);
  if (!current) return { ok: false, error: 'Order not found.' };
  if (current.status !== 'processing') return { ok: false, error: `Only orders still processing can be cancelled (this one is ${current.status}).` };

  const order = await updateRecord(id, (record) => {
    record.status = 'cancelled';
  });
  if (!order) return { ok: false, error: 'Order not found.' };
  return { ok: true, order: toAdminSummary(order) };
}

export async function setReturnStatus(id: string, returnStatus: ReturnStatus): Promise<AdminOrderSummary | null> {
  const order = await updateRecord(id, (record) => {
    record.returnStatus = returnStatus;
  });
  return order ? toAdminSummary(order) : null;
}

export async function setWarrantyStatus(id: string, warrantyStatus: WarrantyStatus): Promise<AdminOrderSummary | null> {
  const order = await updateRecord(id, (record) => {
    record.warrantyStatus = warrantyStatus;
  });
  return order ? toAdminSummary(order) : null;
}

export const ORDER_STATUS_COPY: Record<OrderSummary['status'], string> = {
  processing: 'Your order is being prepared for shipment.',
  shipped: 'Your order is on its way.',
  'out-for-delivery': 'Your order is out for delivery today.',
  delivered: 'Your order has been delivered.',
  cancelled: 'This order has been cancelled.',
};
