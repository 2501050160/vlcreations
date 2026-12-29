import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession, redactProduct, redactStats } from '@/lib/auth';
import {
  computeStats,
  filterAndSortProducts,
  readCategories,
  readProducts,
} from '@/lib/catalog';
import type { SortOption } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getRequestSession(req);
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category') ?? 'all';
  const search = searchParams.get('search') ?? '';
  const priceTierRaw = searchParams.get('priceTier');
  const minPriceRaw = searchParams.get('minPrice');
  const maxPriceRaw = searchParams.get('maxPrice');
  const requestedSort = (searchParams.get('sort') ?? 'code-asc') as SortOption;

  const [allProducts, categories] = await Promise.all([readProducts(), readCategories()]);

  // Never allow unauthenticated callers to leak prices via query/sort filters
  const effectiveProducts = session.authenticated
    ? allProducts
    : allProducts.map(redactProduct);

  const effectiveSort: SortOption = session.authenticated ? requestedSort : 'code-asc';

  const products = filterAndSortProducts(effectiveProducts, {
    category,
    search,
    priceTier: session.authenticated && priceTierRaw ? Number(priceTierRaw) : null,
    minPrice: session.authenticated && minPriceRaw ? Number(minPriceRaw) : null,
    maxPrice: session.authenticated && maxPriceRaw ? Number(maxPriceRaw) : null,
    sort: effectiveSort,
  });

  const rawStats = computeStats(allProducts, categories);
  const stats = session.authenticated ? rawStats : redactStats(rawStats);

  return NextResponse.json({
    authenticated: session.authenticated,
    username: session.username,
    products,
    total: products.length,
    catalogTotal: allProducts.length,
    stats,
  });
}
