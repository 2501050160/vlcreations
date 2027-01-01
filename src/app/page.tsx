import { CatalogDashboard } from '@/components/CatalogDashboard';
import {
  getServerAdminSession,
  getServerSession,
  redactProduct,
  redactStats,
} from '@/lib/auth';
import { computeStats, readCategories, readProducts } from '@/lib/catalog';
import { readSettings } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [session, adminSession, allProductsRaw, categories, settings] = await Promise.all([
    getServerSession(),
    getServerAdminSession(),
    readProducts(),
    readCategories(),
    readSettings(),
  ]);

  const canViewPrices =
    session.authenticated || adminSession.authenticated || settings.publicPricesEnabled;

  const visibleProducts = allProductsRaw.filter((p) => !p.hidden);
  const rawStats = computeStats(visibleProducts, categories);
  const products = canViewPrices ? visibleProducts : visibleProducts.map(redactProduct);
  const stats = canViewPrices ? rawStats : redactStats(rawStats);

  return (
    <CatalogDashboard
      initialProducts={products}
      initialCategories={categories}
      initialStats={stats}
      initialAuthenticated={session.authenticated}
      initialUsername={session.username}
      initialPublicPricesEnabled={settings.publicPricesEnabled}
    />
  );
}
