import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestAdminSession, getRequestSession } from '@/lib/auth';
import { readCategories, readProducts } from '@/lib/catalog';
import { readOrders, readSettings, writeOrders } from '@/lib/store';
import type { OrderItem, OrderRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

const orderSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().min(10).max(24),
  customerNote: z.string().max(400).optional(),
  source: z.enum(['whatsapp', 'copy']).default('whatsapp'),
  items: z
    .array(
      z.object({
        code: z.string().min(1).max(30),
        quantity: z.number().int().min(1).max(999),
      })
    )
    .min(1)
    .max(100),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide your name, phone, and at least one item.' },
      { status: 400 }
    );
  }

  const [products, categories, settings, existingOrders] = await Promise.all([
    readProducts(),
    readCategories(),
    readSettings(),
    readOrders(),
  ]);

  const userSession = getRequestSession(req);
  const adminSession = getRequestAdminSession(req);
  const pricesIncluded =
    userSession.authenticated || adminSession.authenticated || settings.publicPricesEnabled;

  const pMap = new Map(products.map((p) => [p.code.toUpperCase(), p]));
  const cMap = new Map(categories.map((c) => [c.id, c.label]));

  const orderItems: OrderItem[] = [];
  let totalItems = 0;
  let subtotal = 0;
  let totalMrp = 0;

  for (const item of parsed.data.items) {
    const p = pMap.get(item.code.toUpperCase());
    if (!p) continue;
    const price = p.price;
    const mrp = p.mrp ?? p.price;
    totalItems += item.quantity;
    if (price !== null) {
      subtotal += price * item.quantity;
      totalMrp += (mrp ?? price) * item.quantity;
    }
    orderItems.push({
      code: p.code,
      category: cMap.get(p.category) ?? p.category,
      quantity: item.quantity,
      price,
      mrp,
      lineTotal: price !== null ? price * item.quantity : null,
    });
  }

  if (orderItems.length === 0) {
    return NextResponse.json({ error: 'No valid products found in order.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const nextNum =
    existingOrders.reduce((max, o) => {
      const m = o.id.match(/(\d+)$/);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 1000) + 1;

  const record: OrderRecord = {
    id: `ORD-${nextNum}`,
    customerName: parsed.data.customerName.trim(),
    customerPhone: parsed.data.customerPhone.trim(),
    customerNote: parsed.data.customerNote?.trim() ?? '',
    items: orderItems,
    totalItems,
    subtotal,
    totalSavings: Math.max(0, totalMrp - subtotal),
    pricesIncluded,
    source: parsed.data.source,
    status: 'pending',
    seenByAdmin: false,
    createdAt: now,
    updatedAt: now,
  };

  const nextOrders = [record, ...existingOrders].slice(0, 500);
  const saved = await writeOrders(nextOrders);

  return NextResponse.json(
    {
      orderId: record.id,
      status: record.status,
      persisted: saved.persisted,
    },
    { status: 201 }
  );
}
