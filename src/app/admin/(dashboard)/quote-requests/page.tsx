import { listQuoteRequests } from '@/lib/quote/store';
import PageHeader from '@/components/admin/PageHeader';
import QuoteRequestsClient from './QuoteRequestsClient';

export const dynamic = 'force-dynamic';

export default async function AdminQuoteRequestsPage() {
  const quotes = await listQuoteRequests(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Quote requests"
        description="Buyer quote requests stored from /api/quote. This list is the owner notification path. Email is sent only if a free mail service is already configured; it is not required for a request to be stored."
      />
      <QuoteRequestsClient initialQuotes={quotes} />
    </div>
  );
}
