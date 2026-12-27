import { getAllProductsAdmin } from '@/lib/api';
import { getAllOrders } from '@/lib/chat/orders';
import { resolveStore } from '@/types/store';
import type { AdminOrderSummary } from '@/types/admin';
import type { Product } from '@/types/product';

export interface DailySalesPoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface TopSeller {
  title: string;
  quantity: number;
  sample: boolean;
}

export interface ClearBloomDashboardData {
  revenue: number;
  orderCount: number;
  newCustomers: number;
  lowStock: Product[];
  recentOrders: AdminOrderSummary[];
  salesByDay: DailySalesPoint[];
  topSellers: TopSeller[];
  customerGrowth: { date: string; customers: number }[];
}

function orderTotal(order: AdminOrderSummary): number {
  return order.items.reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0);
}

function lastSevenDates(today = new Date()): string[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return date.toISOString().slice(0, 10);
  });
}

export async function getClearBloomDashboardData(): Promise<ClearBloomDashboardData> {
  const [orders, products] = await Promise.all([getAllOrders(), getAllProductsAdmin('clearbloom')]);
  const clearbloomOrders = orders.filter((order) => resolveStore(order.store) === 'clearbloom' && order.status !== 'cancelled');
  const days = lastSevenDates();
  const salesByDay = days.map((date) => {
    const dayOrders = clearbloomOrders.filter((order) => order.placedDate === date);
    return {
      date,
      orders: dayOrders.length,
      revenue: dayOrders.reduce((sum, order) => sum + orderTotal(order), 0),
    };
  });

  const emailsByFirstOrder = new Map<string, string>();
  for (const order of [...clearbloomOrders].sort((a, b) => a.placedDate.localeCompare(b.placedDate))) {
    if (!emailsByFirstOrder.has(order.email)) emailsByFirstOrder.set(order.email, order.placedDate);
  }

  const sellerMap = new Map<string, TopSeller>();
  for (const order of clearbloomOrders) {
    for (const item of order.items) {
      const current = sellerMap.get(item.title) ?? {
        title: item.title,
        quantity: 0,
        sample: item.title.includes('SAMPLE'),
      };
      current.quantity += item.quantity ?? 1;
      sellerMap.set(item.title, current);
    }
  }

  return {
    revenue: clearbloomOrders.reduce((sum, order) => sum + orderTotal(order), 0),
    orderCount: clearbloomOrders.length,
    newCustomers: [...emailsByFirstOrder.values()].filter((date) => days.includes(date)).length,
    lowStock: products.filter((product) => product.stock <= product.lowStockThreshold),
    recentOrders: clearbloomOrders.slice(0, 6),
    salesByDay,
    topSellers: [...sellerMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    customerGrowth: days.map((date) => ({
      date,
      customers: [...emailsByFirstOrder.values()].filter((first) => first <= date).length,
    })),
  };
}
