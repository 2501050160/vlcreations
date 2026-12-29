import { NextResponse } from 'next/server';
import { computeStats, readCategories, readProducts } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [products, categories] = await Promise.all([readProducts(), readCategories()]);
  const stats = computeStats(products, categories);

  const enriched = categories.map((cat) => ({
    ...cat,
    count: stats.categoryCounts[cat.id] ?? 0,
  }));

  return NextResponse.json({
    categories: enriched,
    totalProducts: products.length,
  });
}
