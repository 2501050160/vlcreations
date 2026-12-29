import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestSession, redactProduct } from '@/lib/auth';
import { normalizeCode, readCategories, readProducts, writeProducts } from '@/lib/catalog';
import type { CategoryId } from '@/lib/types';

export const dynamic = 'force-dynamic';

const validCategoryIds = [
  'hair-clip',
  'hair-clip-extension-clips',
  'horizontal-hair-clip',
  'safety-pin',
  'pendant-earrings',
  'only-earrings',
  'earrings-extension',
  'earrings-with-extension',
  'hair-clip-earrings',
  'hair-clip-extension',
  'full-set',
  'uncategorized',
] as const;

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  category: z.enum(validCategoryIds).optional(),
  price: z.number().int().positive().max(100000).nullable().optional(),
  mrp: z.number().int().positive().max(200000).nullable().optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  inStock: z.boolean().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const session = getRequestSession(req);
  const { code } = await context.params;
  const normalized = normalizeCode(code);
  const products = await readProducts();
  const product = products.find((p) => p.code.toUpperCase() === normalized);

  if (!product) {
    return NextResponse.json({ error: `Product ${normalized} not found` }, { status: 404 });
  }

  return NextResponse.json({
    product: session.authenticated ? product : redactProduct(product),
    authenticated: session.authenticated,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const session = getRequestSession(req);
  if (!session.authenticated) {
    return NextResponse.json(
      { error: 'Please log in to edit product details.' },
      { status: 401 }
    );
  }

  const { code } = await context.params;
  const normalized = normalizeCode(code);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [products, categories] = await Promise.all([readProducts(), readCategories()]);
  const idx = products.findIndex((p) => p.code.toUpperCase() === normalized);
  if (idx === -1) {
    return NextResponse.json({ error: `Product ${normalized} not found` }, { status: 404 });
  }

  const current = products[idx];
  const updates = parsed.data;

  const nextPrice = updates.price !== undefined ? updates.price : current.price;
  let nextMrp = updates.mrp !== undefined ? updates.mrp : current.mrp;
  if (nextPrice !== null && (nextMrp === null || nextMrp <= nextPrice)) {
    nextMrp = Math.ceil((nextPrice * 1.9) / 10) * 10;
  }

  const discountAmount =
    nextPrice !== null && nextMrp !== null ? nextMrp - nextPrice : null;
  const discountPercent =
    nextPrice !== null && nextMrp !== null && nextMrp > 0
      ? Math.round(((nextMrp - nextPrice) / nextMrp) * 100)
      : null;

  const updated = {
    ...current,
    ...(updates.name !== undefined ? { name: updates.name } : {}),
    ...(updates.category !== undefined
      ? { category: updates.category as Exclude<CategoryId, 'all'> }
      : {}),
    ...(updates.tags !== undefined ? { tags: updates.tags } : {}),
    ...(updates.inStock !== undefined ? { inStock: updates.inStock } : {}),
    price: nextPrice,
    mrp: nextPrice === null ? null : nextMrp,
    discountAmount,
    discountPercent,
    pricePending: nextPrice === null,
  };

  products[idx] = updated;
  const saveResult = await writeProducts(products);

  return NextResponse.json({
    product: updated,
    persisted: saveResult.persisted,
    message: saveResult.message,
    categoryValid: categories.some((c) => c.id === updated.category),
  });
}
