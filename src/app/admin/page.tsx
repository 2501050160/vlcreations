import { AdminDashboard } from '@/components/AdminDashboard';
import { getServerAdminSession } from '@/lib/auth';
import { readCategories, readProducts } from '@/lib/catalog';
import { getStorageMode, readOrders, readSettings } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const admin = await getServerAdminSession();
  const [settings, categories] = await Promise.all([readSettings(), readCategories()]);

  const products = admin.authenticated ? await readProducts() : [];
  const orders = admin.authenticated ? await readOrders() : [];

  return (
    <AdminDashboard
      initialAuthenticated={admin.authenticated}
      initialSettings={settings}
      initialStorageMode={getStorageMode()}
      initialCategories={categories}
      initialProducts={products}
      initialOrders={orders}
    />
  );
}
