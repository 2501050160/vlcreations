import { NextRequest, NextResponse } from 'next/server';
import { getRequestAdminSession, getRequestSession, redactStats } from '@/lib/auth';
import { computeStats, readCategories, readProducts } from '@/lib/catalog';
import { readSettings } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getRequestSession(req);
  const adminSession = getRequestAdminSession(req);
  const settings = await readSettings();
  const canViewPrices =
    session.authenticated || adminSession.authenticated || settings.publicPricesEnabled;

  const [products, categories] = await Promise.all([readProducts(), readCategories()]);
  const visible = products.filter((p) => !p.hidden);
  const rawStats = computeStats(visible, categories);
  return NextResponse.json({
    authenticated: session.authenticated,
    publicPricesEnabled: settings.publicPricesEnabled,
    canViewPrices,
    stats: canViewPrices ? rawStats : redactStats(rawStats),
  });
}
