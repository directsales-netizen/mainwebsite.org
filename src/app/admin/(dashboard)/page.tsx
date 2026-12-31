import Link from 'next/link';
import { Inbox, Receipt, ShoppingBag, Users } from 'lucide-react';
import { getAllVisitorRequests } from '@/lib/admin/requests';
import { listQuoteRequests } from '@/lib/quote/store';
import { getAllCustomers } from '@/lib/admin/customers';
import { getAllOrders } from '@/lib/chat/orders';
import { listApprovedQuotes } from '@/lib/checkout/approvedQuotes';
import { syncStripeCheckoutPurchases } from '@/lib/stripe/syncPurchases';
import PageHeader from '@/components/admin/PageHeader';
import StatCard from '@/components/admin/StatCard';
import { accessibility, cn } from '@/design';

export const dynamic = 'force-dynamic';

export default async function AdminInboxPage() {
  await syncStripeCheckoutPurchases().catch((error) => {
    console.warn('[admin] Stripe purchase sync skipped:', error instanceof Error ? error.message : 'unknown error');
  });

  const [visitorRequests, quoteRequests, customers, orders, approvedQuotes] = await Promise.all([
    getAllVisitorRequests(),
    listQuoteRequests(100),
    getAllCustomers(),
    getAllOrders(),
    listApprovedQuotes(),
  ]);

  const purchases = [
    ...orders.map((order) => ({
      id: order.id,
      when: order.placedDate,
      label: `${order.id} · ${order.email}`,
      href: `/admin/orders/${order.id}`,
    })),
    ...approvedQuotes
      .filter((quote) => quote.status === 'paid')
      .map((quote) => ({
        id: quote.reference,
        when: quote.paidAt ?? quote.createdAt,
        label: `${quote.reference} · ${quote.email} · paid quote`,
        href: '/admin/quotes',
      })),
  ].sort((a, b) => b.when.localeCompare(a.when));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Inbox"
        description="Quote requests, contact requests, new customer accounts, and purchases, newest first."
      />

      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">
        <StatCard label="Quote requests" value={String(quoteRequests.length)} icon={Receipt} />
        <StatCard label="Contact requests" value={String(visitorRequests.length)} icon={Inbox} />
        <StatCard label="Customer accounts" value={String(customers.length)} icon={Users} />
        <StatCard label="Purchases" value={String(purchases.length)} icon={ShoppingBag} />
      </div>

      <InboxSection
        title="Quote requests"
        href="/admin/quote-requests"
        empty="No quote requests stored yet."
        items={quoteRequests.slice(0, 8).map((quote) => ({
          id: quote.id,
          title: `${quote.reference} · ${quote.name}`,
          detail: `${quote.email} · ${new Date(quote.createdAt).toLocaleString()}`,
        }))}
      />
      <InboxSection
        title="Contact requests"
        href="/admin/requests"
        empty="No contact requests stored yet."
        items={visitorRequests.slice(0, 8).map((request) => ({
          id: request.id,
          title: `${request.id} · ${request.clientName ?? request.email ?? 'Visitor'}`,
          detail: `${request.kind} · ${new Date(request.createdAt).toLocaleString()}`,
        }))}
      />
      <InboxSection
        title="New customer accounts"
        href="/admin/customers"
        empty="No customer accounts stored yet."
        items={customers.slice(0, 8).map((customer) => ({
          id: customer.id,
          title: `${customer.name} · ${customer.email}`,
          detail: `Joined ${customer.joinedDate}`,
        }))}
      />
      <InboxSection
        title="Purchases"
        href="/admin/purchases"
        empty="No purchases recorded yet."
        items={purchases.slice(0, 8).map((purchase) => ({
          id: purchase.id,
          title: purchase.label,
          detail: purchase.when,
        }))}
      />
    </div>
  );
}

function InboxSection({
  title,
  href,
  empty,
  items,
}: {
  title: string;
  href: string;
  empty: string;
  items: Array<{ id: string; title: string; detail: string }>;
}) {
  return (
    <section className="rounded-lg border border-neutral-titanium/20 bg-bg-secondary p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h5 font-heading font-semibold text-neutral-white">{title}</h2>
        <Link href={href} className={cn(accessibility.focusRing, 'text-body-sm font-body text-accent-primary hover:underline')}>
          View all
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-body-sm font-body text-neutral-silver">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="text-body-sm font-body text-neutral-light-gray">
              <span className="text-neutral-white">{item.title}</span>
              <span className="text-neutral-silver"> — {item.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
