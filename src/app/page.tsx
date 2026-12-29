import { CatalogDashboard } from '@/components/CatalogDashboard';
import { getServerSession, redactProduct, redactStats } from '@/lib/auth';
import { computeStats, readCategories, readProducts } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [session, allProducts, categories] = await Promise.all([
    getServerSession(),
    readProducts(),
    readCategories(),
  ]);

  const rawStats = computeStats(allProducts, categories);
  const products = session.authenticated
    ? allProducts
    : allProducts.map(redactProduct);
  const stats = session.authenticated ? rawStats : redactStats(rawStats);

  return (
    <CatalogDashboard
      initialProducts={products}
      initialCategories={categories}
      initialStats={stats}
      initialAuthenticated={session.authenticated}
      initialUsername={session.username}
    />
  );
}
