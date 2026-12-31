'use client';

import { useState } from 'react';
import { adminFetch, extractAdminErrorMessage } from '@/lib/admin/adminFetch';
import { accessibility, buttonVariants, cn, inputVariants, spacing } from '@/design';
import EmptyState from '@/components/admin/EmptyState';
import { formatUsdFromCents } from '@/lib/money';
import { PAYMENT_METHOD_LABELS } from '@/lib/purchases/plans';
import type { ManualPurchase } from '@/lib/purchases/store';

export default function PurchasesClient({ initialPurchases }: { initialPurchases: ManualPurchase[] }) {
  const [purchases, setPurchases] = useState(initialPurchases);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [invoiceNumbers, setInvoiceNumbers] = useState<Record<string, string>>({});

  async function patchPurchase(id: string, body: Record<string, string>) {
    setError(null);
    setPendingId(id);
    const response = await adminFetch(`/api/admin/purchases/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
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
    return (
      <EmptyState
        title="No purchases yet"
        description="Plan requests appear here as pending payment. Mark the invoice sent, then paid or cancelled."
      />
    );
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
              {purchase.plan}
              {typeof purchase.amountCents === 'number' ? ` · ${formatUsdFromCents(purchase.amountCents)}` : ''}
              {' · '}
              {purchase.name} · {purchase.businessName} · {purchase.email} · {purchase.phone}
            </p>
            <p className="mt-1 text-body-sm font-body text-neutral-silver">
              {PAYMENT_METHOD_LABELS[purchase.paymentMethod]} · {purchase.status}
              {purchase.paypalInvoiceNumber ? ` · invoice ${purchase.paypalInvoiceNumber}` : ''}
              {purchase.invoiceSentAt ? ` · invoice sent ${new Date(purchase.invoiceSentAt).toLocaleString()}` : ''}
              {purchase.paidAt ? ` · paid ${new Date(purchase.paidAt).toLocaleString()}` : ''}
              {purchase.cancelledAt ? ` · cancelled ${new Date(purchase.cancelledAt).toLocaleString()}` : ''}
            </p>
            {(purchase.status === 'pending payment' || purchase.status === 'invoice sent') && (
              <div className="mt-3 flex flex-col gap-2">
                {purchase.status === 'pending payment' && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div>
                      <label htmlFor={`invoice-${purchase.id}`} className="mb-1 block text-label-sm font-body text-neutral-silver">
                        PayPal invoice number
                      </label>
                      <input
                        id={`invoice-${purchase.id}`}
                        value={invoiceNumbers[purchase.id] ?? ''}
                        onChange={(event) =>
                          setInvoiceNumbers((current) => ({ ...current, [purchase.id]: event.target.value }))
                        }
                        className={inputVariants.base}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={pendingId === purchase.id}
                      onClick={() =>
                        patchPurchase(purchase.id, {
                          status: 'invoice sent',
                          paypalInvoiceNumber: invoiceNumbers[purchase.id] ?? '',
                        })
                      }
                      className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'text-body-sm')}
                    >
                      Invoice sent
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {purchase.status === 'invoice sent' && (
                    <button
                      type="button"
                      disabled={pendingId === purchase.id}
                      onClick={() => patchPurchase(purchase.id, { status: 'paid' })}
                      className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'text-body-sm')}
                    >
                      Mark paid
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={pendingId === purchase.id}
                    onClick={() => patchPurchase(purchase.id, { status: 'cancelled' })}
                    className={cn(buttonVariants.secondary, spacing.buttonPadding, accessibility.focusRing, 'text-body-sm')}
                  >
                    Mark cancelled
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
