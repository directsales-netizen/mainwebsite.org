import { getAllProductsAdmin } from '@/lib/api';
import PageHeader from '@/components/admin/PageHeader';
import ClearBloomProductsClient from './ProductsClient';

export default async function AdminClearBloomProductsPage() {
  const products = await getAllProductsAdmin('clearbloom');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="ClearBloom products"
        description="Manage ClearBloom plants, fish, and decorations. SAMPLE rows are placeholders, not real listings."
      />
      <ClearBloomProductsClient initialProducts={products} />
    </div>
  );
}
