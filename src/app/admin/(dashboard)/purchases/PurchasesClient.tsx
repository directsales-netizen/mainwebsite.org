'use client';

import { useState } from 'react';
import { adminFetch, extractAdminErrorMessage } from '@/lib/admin/adminFetch';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import EmptyState from '@/components/admin/EmptyState';
import { PAYMENT_METHOD_LABELS } from '@/lib/purchases/plans';
import type { ManualPurchase } from '@/lib/purchases/store';

export default function PurchasesClient({ initialPurchases }: { initialPurchases: ManualPurchase[] }) {
  const [purchases, setPurchases] = useState(initialPurchases);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function updateStatus(id: string, status: 'paid' | 'cancelled') {
    setError(null);
    setPendingId(id);
    const response = await adminFetch(`/api/admin/purchases/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    setPendingId(null);
    if (!response.ok) {
      setError(await extractAdminErrorMessage(response, 'Unable to update this purchase.'));
      return;
    }
    const updated: ManualPurchase = await response.json();
    setPurchases((current) => current.map((purchase) => (purchase.id === updated.id ? updated : purchase)));
  }

  if (purchases.length === 0) {
    return <EmptyState title="No purchases yet" description="Plan requests appear here as pending payment until an admin marks them paid or cancelled." />;
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {purchases.map((purchase) => (
          <li key={purchase.id} className="rounded-lg border border-neutral-titanium/20 bg-bg-secondary p-4">
            <div className="flex flex-col gap-1 tablet:flex-row tablet:items-baseline tablet:justify-between">
              <p className="font-medium text-neutral-white">{purchase.id}</p>
              <p className="text-body-sm font-body text-neutral-silver">{new Date(purchase.createdAt).toLocaleString()}</p>
            </div>
            <p className="mt-1 text-body-sm font-body text-neutral-light-gray">
              {purchase.plan} · {purchase.name} · {purchase.businessName} · {purchase.email} · {purchase.phone}
            </p>
            <p className="mt-1 text-body-sm font-body text-neutral-silver">
              {PAYMENT_METHOD_LABELS[purchase.paymentMethod]} · {purchase.status}
              {purchase.paidAt ? ` · paid ${new Date(purchase.paidAt).toLocaleString()}` : ''}
              {purchase.cancelledAt ? ` · cancelled ${new Date(purchase.cancelledAt).toLocaleString()}` : ''}
            </p>
            {purchase.status === 'pending payment' && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pendingId === purchase.id}
                  onClick={() => updateStatus(purchase.id, 'paid')}
                  className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'text-body-sm')}
                >
                  Mark paid
                </button>
                <button
                  type="button"
                  disabled={pendingId === purchase.id}
                  onClick={() => updateStatus(purchase.id, 'cancelled')}
                  className={cn(buttonVariants.secondary, spacing.buttonPadding, accessibility.focusRing, 'text-body-sm')}
                >
                  Mark cancelled
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
