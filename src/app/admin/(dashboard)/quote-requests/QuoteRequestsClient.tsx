'use client';

import EmptyState from '@/components/admin/EmptyState';
import type { QuoteRequestRecord } from '@/lib/quote/d1Store';

export default function QuoteRequestsClient({ initialQuotes }: { initialQuotes: QuoteRequestRecord[] }) {
  if (initialQuotes.length === 0) {
    return <EmptyState title="No quote requests yet" description="New requests from /quote appear here after they are stored." />;
  }

  return (
    <ul className="flex flex-col gap-4">
      {initialQuotes.map((quote) => (
        <li key={quote.id} className="rounded-lg border border-neutral-titanium/20 bg-bg-secondary p-5">
          <div className="flex flex-col gap-1 tablet:flex-row tablet:items-baseline tablet:justify-between">
            <p className="text-body-md font-body font-semibold text-neutral-white">{quote.reference}</p>
            <p className="text-body-sm font-body text-neutral-silver">{new Date(quote.createdAt).toLocaleString()}</p>
          </div>
          <p className="mt-2 text-body-sm font-body text-neutral-light-gray">
            {quote.name} · {quote.email}
            {quote.phone ? ` · ${quote.phone}` : ''}
          </p>
          {quote.organization && <p className="mt-1 text-body-sm font-body text-neutral-silver">Organization: {quote.organization}</p>}
          {quote.solicitationNumber && <p className="mt-1 text-body-sm font-body text-neutral-silver">Solicitation: {quote.solicitationNumber}</p>}
          {quote.deliveryLocation && <p className="mt-1 text-body-sm font-body text-neutral-silver">Delivery: {quote.deliveryLocation}</p>}
          {quote.neededBy && <p className="mt-1 text-body-sm font-body text-neutral-silver">Needed by: {quote.neededBy}</p>}
          {quote.orderFrequency && <p className="mt-1 text-body-sm font-body text-neutral-silver">Order frequency: {quote.orderFrequency}</p>}
          {quote.supplyList && <p className="mt-1 whitespace-pre-wrap text-body-sm font-body text-neutral-silver">Supply list: {quote.supplyList}</p>}
          <ul className="mt-3 list-disc pl-5 text-body-sm font-body text-neutral-light-gray">
            {quote.items.map((item, index) => (
              <li key={`${quote.id}-${index}`}>
                {item.quantity} × {item.title}
              </li>
            ))}
          </ul>
          {quote.notes && <p className="mt-3 text-body-sm font-body text-neutral-silver">Notes: {quote.notes}</p>}
        </li>
      ))}
    </ul>
  );
}
