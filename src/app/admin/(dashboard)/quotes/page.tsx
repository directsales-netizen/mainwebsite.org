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
        description="Custom and business invoices. The total you enter here is the quote on file. Customers request a plan at /pay, and payment is arranged manually."
      />
      <QuotesClient initialQuotes={quotes} />
    </div>
  );
}
