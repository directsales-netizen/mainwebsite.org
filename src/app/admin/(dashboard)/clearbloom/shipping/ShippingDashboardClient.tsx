'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminFetch, extractAdminErrorMessage } from '@/lib/admin/adminFetch';
import type { AdminOrderSummary } from '@/types/admin';
import type { OrderSummary } from '@/types/chat';
import { FULFILLMENT_LABELS, type FulfillmentType } from '@/lib/clearbloom/fulfillment';
import { accessibility, cardVariants, cn, inputVariants } from '@/design';
import StatusBadge from '@/components/admin/StatusBadge';
import { SHIPMENT_STATUS_LABEL, SHIPMENT_STATUS_TONE } from '@/lib/admin/orderLabels';

const STATUS_OPTIONS: OrderSummary['status'][] = ['processing', 'out-for-delivery', 'shipped', 'delivered', 'cancelled'];

const OWNER_STATUS_LABEL: Record<OrderSummary['status'], string> = {
  processing: 'Pending',
  'out-for-delivery': 'Out for delivery',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function ShippingDashboardClient({ initialOrders }: { initialOrders: AdminOrderSummary[] }) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [fulfillmentFilter, setFulfillmentFilter] = useState<FulfillmentType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<OrderSummary['status'] | 'all'>('all');
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      orders.filter((order) => {
        if (fulfillmentFilter !== 'all' && (order.fulfillmentType ?? 'shipping') !== fulfillmentFilter) return false;
        if (statusFilter !== 'all' && order.status !== statusFilter) return false;
        return true;
      }),
    [orders, fulfillmentFilter, statusFilter]
  );

  async function updateStatus(order: AdminOrderSummary, status: OrderSummary['status']) {
    setError(null);
    const response = await adminFetch(`/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (response.ok) {
      const updated: AdminOrderSummary = await response.json();
      setOrders((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      router.refresh();
    } else {
      setError(await extractAdminErrorMessage(response, `Unable to update order ${order.id}.`));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-4">
        {(['processing', 'out-for-delivery', 'shipped', 'delivered'] as const).map((status) => (
          <div key={status} className={cn(cardVariants.minimal, 'flex flex-col gap-1')}>
            <span className="text-caption font-body text-neutral-silver">{OWNER_STATUS_LABEL[status]}</span>
            <span className="text-h5 font-heading font-semibold text-neutral-white">
              {orders.filter((order) => order.status === status).length}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={fulfillmentFilter}
          onChange={(event) => setFulfillmentFilter(event.target.value as typeof fulfillmentFilter)}
          className={`${inputVariants.base} w-auto`}
          aria-label="Filter by fulfillment type"
        >
          <option value="all">All fulfillment types</option>
          <option value="local_delivery">Local delivery</option>
          <option value="shipping">Shipping</option>
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          className={`${inputVariants.base} w-auto`}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {OWNER_STATUS_LABEL[status]}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-body-sm font-body text-error">{error}</p>}

      <div className="grid gap-3">
        {filtered.length === 0 && <p className="text-body-sm text-neutral-silver">No ClearBloom orders match these filters.</p>}
        {filtered.map((order) => (
          <article key={order.id} className={cn(cardVariants.base, 'flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between')}>
            <div>
              <Link href={`/admin/orders/${order.id}`} className="font-medium text-neutral-white hover:text-accent-primary hover:underline">
                {order.id}
              </Link>
              <p className="text-body-sm text-neutral-silver">
                {FULFILLMENT_LABELS[order.fulfillmentType ?? 'shipping']}
                {order.containsLiveFish ? ' · live fish' : ''}
                {order.shippingAddress ? ` · ${order.shippingAddress.city}, ${order.shippingAddress.zip}` : ''}
              </p>
              <p className="text-caption text-neutral-silver">{order.items.map((item) => item.title).join(', ')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={SHIPMENT_STATUS_TONE[order.status]} label={OWNER_STATUS_LABEL[order.status] ?? SHIPMENT_STATUS_LABEL[order.status]} />
              <select
                aria-label={`Update status for order ${order.id}`}
                value={order.status}
                onChange={(event) => updateStatus(order, event.target.value as OrderSummary['status'])}
                className={`${inputVariants.base} w-auto py-1.5 text-caption ${accessibility.focusRing}`}
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {OWNER_STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
