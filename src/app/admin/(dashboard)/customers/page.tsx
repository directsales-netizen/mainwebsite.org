import { getAllCustomers } from '@/lib/admin/customers';
import PageHeader from '@/components/admin/PageHeader';
import CustomersClient from './CustomersClient';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  const customers = await getAllCustomers();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Customers" description="Customer accounts, newest sign-ups first." />
      <CustomersClient initialCustomers={customers} />
    </div>
  );
}
