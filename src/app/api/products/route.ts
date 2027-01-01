import { NextRequest, NextResponse } from 'next/server';
import {
  getRequestAdminSession,
  getRequestSession,
  redactProduct,
  redactStats,
} from '@/lib/auth';
import {
  computeStats,
  filterAndSortProducts,
  readCategories,
  readProducts,
} from '@/lib/catalog';
import { readSettings } from '@/lib/store';
import type { SortOption } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getRequestSession(req);
  const adminSession = getRequestAdminSession(req);
  const settings = await readSettings();
  const canViewPrices =
    session.authenticated || adminSession.authenticated || settings.publicPricesEnabled;

  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category') ?? 'all';
  const search = searchParams.get('search') ?? '';
  const priceTierRaw = searchParams.get('priceTier');
  const minPriceRaw = searchParams.get('minPrice');
  const maxPriceRaw = searchParams.get('maxPrice');
  const requestedSort = (searchParams.get('sort') ?? 'code-asc') as SortOption;

  const [allProductsRaw, categories] = await Promise.all([readProducts(), readCategories()]);

  // Hide admin-hidden products from normal users
  const visibleProducts = allProductsRaw.filter((p) => !p.hidden);

  // Never allow callers without price access to leak prices via query/sort filters
  const effectiveProducts = canViewPrices
    ? visibleProducts
    : visibleProducts.map(redactProduct);

  const effectiveSort: SortOption = canViewPrices ? requestedSort : 'code-asc';

  const products = filterAndSortProducts(effectiveProducts, {
    category,
    search,
    priceTier: canViewPrices && priceTierRaw ? Number(priceTierRaw) : null,
    minPrice: canViewPrices && minPriceRaw ? Number(minPriceRaw) : null,
    maxPrice: canViewPrices && maxPriceRaw ? Number(maxPriceRaw) : null,
    sort: effectiveSort,
  });

  const rawStats = computeStats(visibleProducts, categories);
  const stats = canViewPrices ? rawStats : redactStats(rawStats);

  return NextResponse.json({
    authenticated: session.authenticated,
    username: session.username,
    publicPricesEnabled: settings.publicPricesEnabled,
    canViewPrices,
    products,
    total: products.length,
    catalogTotal: visibleProducts.length,
    stats,
  });
}
