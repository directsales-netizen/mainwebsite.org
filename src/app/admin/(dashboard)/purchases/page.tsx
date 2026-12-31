import { listManualPurchases } from '@/lib/purchases/store';
import PageHeader from '@/components/admin/PageHeader';
import PurchasesClient from './PurchasesClient';

export const dynamic = 'force-dynamic';

export default async function AdminPurchasesPage() {
  const purchases = await listManualPurchases();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchases"
        description="Plan requests, newest first. Record the PayPal invoice number, then mark the request paid after payment is received, or cancel it."
      />
      <PurchasesClient initialPurchases={purchases} />
    </div>
  );
}
