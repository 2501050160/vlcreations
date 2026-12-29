import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession, redactStats } from '@/lib/auth';
import { computeStats, readCategories, readProducts } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getRequestSession(req);
  const [products, categories] = await Promise.all([readProducts(), readCategories()]);
  const rawStats = computeStats(products, categories);
  return NextResponse.json({
    authenticated: session.authenticated,
    stats: session.authenticated ? rawStats : redactStats(rawStats),
  });
}
