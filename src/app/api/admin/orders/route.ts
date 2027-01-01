import { NextRequest, NextResponse } from 'next/server';
import { getRequestAdminSession } from '@/lib/auth';
import { readOrders, writeOrders } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  const orders = await readOrders();
  const counts = {
    all: orders.length,
    pending: orders.filter((o) => o.status === 'pending').length,
    confirmed: orders.filter((o) => o.status === 'confirmed').length,
    ignored: orders.filter((o) => o.status === 'ignored').length,
    unread: orders.filter((o) => !o.seenByAdmin).length,
  };

  return NextResponse.json({ orders, counts });
}

/** Mark all orders as seen by admin */
export async function POST(req: NextRequest) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  const orders = await readOrders();
  const updated = orders.map((o) => ({ ...o, seenByAdmin: true }));
  await writeOrders(updated);
  return NextResponse.json({ ok: true, unread: 0 });
}
