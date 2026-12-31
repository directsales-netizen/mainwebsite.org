import Link from 'next/link';
import { getAllOrders } from '@/lib/chat/orders';
import { listApprovedQuotes } from '@/lib/checkout/approvedQuotes';
import { syncStripeCheckoutPurchases } from '@/lib/stripe/syncPurchases';
import PageHeader from '@/components/admin/PageHeader';
import EmptyState from '@/components/admin/EmptyState';
import { accessibility, cn } from '@/design';

export const dynamic = 'force-dynamic';

export default async function AdminPurchasesPage() {
  const sync = await syncStripeCheckoutPurchases().catch(() => ({
    scanned: 0,
    recorded: 0,
    skipped: 0,
    reason: 'sync-failed',
  }));
  const [orders, quotes] = await Promise.all([getAllOrders(), listApprovedQuotes()]);

  const rows = [
    ...orders.map((order) => ({
      id: order.id,
      when: order.placedDate,
      email: order.email,
      kind: order.paymentProvider ? `${order.paymentProvider} order` : 'Order',
      amount: order.items.reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0),
      href: `/admin/orders/${order.id}`,
    })),
    ...quotes
      .filter((quote) => quote.status === 'paid')
      .map((quote) => ({
        id: quote.reference,
        when: (quote.paidAt ?? quote.createdAt).slice(0, 10),
        email: quote.email,
        kind: 'Paid quote',
        amount: quote.amountCents / 100,
        href: '/admin/quotes',
      })),
  ].sort((a, b) => b.when.localeCompare(a.when) || b.id.localeCompare(a.id));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchases"
        description="Membership, plan, quote, and order payments recorded from checkout webhooks or a Stripe lookup, newest first."
      />
      {sync.recorded > 0 && (
        <p role="status" className="text-body-sm font-body text-neutral-light-gray">
          Recorded {sync.recorded} completed Stripe Checkout {sync.recorded === 1 ? 'session' : 'sessions'} that were missing from this list.
        </p>
      )}
      {rows.length === 0 ? (
        <EmptyState
          title="No purchases yet"
          description="Paid Stripe Checkout sessions and approved-quote payments appear here after they are recorded."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={`${row.kind}-${row.id}`} className="rounded-lg border border-neutral-titanium/20 bg-bg-secondary p-4">
              <div className="flex flex-col gap-1 tablet:flex-row tablet:items-baseline tablet:justify-between">
                <Link href={row.href} className={cn(accessibility.focusRing, 'font-medium text-neutral-white hover:text-accent-primary')}>
                  {row.id}
                </Link>
                <span className="text-body-sm font-body text-neutral-silver">{row.when}</span>
              </div>
              <p className="mt-1 text-body-sm font-body text-neutral-light-gray">
                {row.kind} · {row.email} · ${row.amount.toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
