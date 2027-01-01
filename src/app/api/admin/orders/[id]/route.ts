import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestAdminSession } from '@/lib/auth';
import { readOrders, writeOrders } from '@/lib/store';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'ignored']).optional(),
  seenByAdmin: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid order update' }, { status: 400 });
  }

  const orders = await readOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: `Order ${id} not found` }, { status: 404 });
  }

  const updated = {
    ...orders[idx],
    ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    ...(parsed.data.seenByAdmin !== undefined
      ? { seenByAdmin: parsed.data.seenByAdmin }
      : { seenByAdmin: true }),
    updatedAt: new Date().toISOString(),
  };

  orders[idx] = updated;
  const saved = await writeOrders(orders);

  return NextResponse.json({ order: updated, persisted: saved.persisted });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  const { id } = await context.params;
  const orders = await readOrders();
  const next = orders.filter((o) => o.id !== id);
  if (next.length === orders.length) {
    return NextResponse.json({ error: `Order ${id} not found` }, { status: 404 });
  }

  const saved = await writeOrders(next);
  return NextResponse.json({ deletedId: id, remaining: next.length, persisted: saved.persisted });
}
