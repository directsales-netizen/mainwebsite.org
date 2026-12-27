import { Playfair_Display, Poppins } from 'next/font/google';
import Link from 'next/link';
import { getClearBloomDashboardData } from '@/lib/clearbloom/dashboard';
import './dashboard.css';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-cb-body' });
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-cb-display' });

function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export default async function AdminClearBloomDashboardPage() {
  const data = await getClearBloomDashboardData();
  const maxRevenue = Math.max(...data.salesByDay.map((day) => day.revenue), 1);
  const maxGrowth = Math.max(...data.customerGrowth.map((day) => day.customers), 1);

  return (
    <div className={`cb-admin ${poppins.variable} ${playfair.variable}`} style={{ fontFamily: 'var(--font-cb-body), sans-serif' }}>
      <p style={{ color: '#2f5a45', marginTop: 0 }}>ClearBloom Aquatics</p>
      <h1>Dashboard</h1>
      <p style={{ color: '#2f5a45' }}>
        Figures below come from ClearBloom orders and inventory in this app. SAMPLE orders stay labeled SAMPLE. Chats, tickets, and traffic sources are not connected for this store.
      </p>

      <div className="cb-admin-kpis" style={{ marginTop: '1rem' }}>
        <div className="cb-admin-card"><strong>Total revenue</strong><p>{money(data.revenue)}</p></div>
        <div className="cb-admin-card"><strong>Total orders</strong><p>{data.orderCount}</p></div>
        <div className="cb-admin-card"><strong>New customers</strong><p>{data.newCustomers} in the last 7 days</p></div>
        <div className="cb-admin-card"><strong>Active chats</strong><p>Not connected yet</p></div>
        <div className="cb-admin-card"><strong>Low stock items</strong><p>{data.lowStock.length}</p></div>
        <div className="cb-admin-card"><strong>Open support tickets</strong><p>Not connected yet</p></div>
      </div>

      <div className="cb-admin-grid" style={{ marginTop: '0.75rem' }}>
        <section className="cb-admin-card">
          <h2>Sales overview</h2>
          <p>Last 7 days, ClearBloom order revenue.</p>
          <div className="cb-admin-chart" aria-hidden="true">
            {data.salesByDay.map((day) => (
              <div key={day.date} className="cb-admin-bar" style={{ height: `${Math.max(8, (day.revenue / maxRevenue) * 100)}%` }} title={`${day.date}: ${money(day.revenue)}`} />
            ))}
          </div>
          <p>{data.salesByDay.map((day) => `${day.date.slice(5)} ${money(day.revenue)}`).join(' · ')}</p>
        </section>

        <section className="cb-admin-card">
          <h2>Recent orders</h2>
          {data.recentOrders.length === 0 ? (
            <p className="cb-admin-empty">No ClearBloom orders yet.</p>
          ) : (
            <ul>
              {data.recentOrders.map((order) => (
                <li key={order.id}>
                  <Link href={`/admin/orders/${order.id}`}>{order.id}</Link>
                  {' · '}
                  {order.status}
                  {order.id.startsWith('CB-SAMPLE') ? ' · SAMPLE' : ''}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cb-admin-card">
          <h2>Inventory alerts</h2>
          {data.lowStock.length === 0 ? (
            <p className="cb-admin-empty">No ClearBloom products are at or below the low-stock threshold.</p>
          ) : (
            <ul>
              {data.lowStock.map((product) => (
                <li key={product.id}>
                  {product.title} · {product.stock} left{product.sample ? ' · SAMPLE' : ''}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cb-admin-card">
          <h2>Live chats</h2>
          <p className="cb-admin-empty">Not connected yet. ClearBloom does not have a store-tagged chat inbox.</p>
        </section>

        <section className="cb-admin-card">
          <h2>Support tickets</h2>
          <p className="cb-admin-empty">Not connected yet. Support requests are not tagged by store.</p>
        </section>

        <section className="cb-admin-card">
          <h2>Top selling products</h2>
          {data.topSellers.length === 0 ? (
            <p className="cb-admin-empty">No ClearBloom order lines yet.</p>
          ) : (
            <ol>
              {data.topSellers.map((item) => (
                <li key={item.title}>
                  {item.title} · {item.quantity}
                  {item.sample ? ' · SAMPLE' : ''}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="cb-admin-card">
          <h2>Customer growth</h2>
          <p>Unique ClearBloom order emails, cumulative across the last 7 days.</p>
          <div className="cb-admin-chart" aria-hidden="true">
            {data.customerGrowth.map((day) => (
              <div key={day.date} className="cb-admin-bar" style={{ height: `${Math.max(8, (day.customers / maxGrowth) * 100)}%` }} />
            ))}
          </div>
        </section>

        <section className="cb-admin-card">
          <h2>Traffic sources</h2>
          <p className="cb-admin-empty">Not connected yet. No tracker was added for ClearBloom.</p>
        </section>
      </div>

      <section className="cb-admin-card" style={{ marginTop: '0.75rem' }}>
        <h2>Quick actions</h2>
        <div className="cb-admin-actions" style={{ marginTop: '0.75rem' }}>
          <Link href="/admin/clearbloom/products">Manage products</Link>
          <Link href="/admin/orders">View orders</Link>
          <Link href="/admin/clearbloom/shipping">Shipping dashboard</Link>
        </div>
      </section>
    </div>
  );
}
