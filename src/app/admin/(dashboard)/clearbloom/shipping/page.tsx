import { getAllOrders } from '@/lib/chat/orders';
import PageHeader from '@/components/admin/PageHeader';
import ShippingDashboardClient from './ShippingDashboardClient';

export default async function AdminClearBloomShippingPage() {
  const orders = (await getAllOrders()).filter((order) => (order.store ?? 'technoir') === 'clearbloom');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="ClearBloom shipping and delivery"
        description="Owner view of ClearBloom orders by fulfillment type and status. SAMPLE rows are placeholders."
      />
      <ShippingDashboardClient initialOrders={orders} />
    </div>
  );
}
