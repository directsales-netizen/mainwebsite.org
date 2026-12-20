import { listApprovedQuotes } from '@/lib/checkout/approvedQuotes';
import PageHeader from '@/components/admin/PageHeader';
import QuotesClient from './QuotesClient';

export const dynamic = 'force-dynamic';

export default async function AdminQuotesPage() {
  const quotes = await listApprovedQuotes();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Approved quotes"
        description="Custom, government, and business invoices. The total you enter here is what the customer pays at /pay. Shop catalog prices are not changed, and issuing a quote does not charge a card."
      />
      <QuotesClient initialQuotes={quotes} />
    </div>
  );
}
