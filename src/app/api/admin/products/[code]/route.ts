import { promises as fs } from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestAdminSession } from '@/lib/auth';
import {
  normalizeCode,
  readProducts,
  suggestRoundMrp,
  VALID_CATEGORY_IDS,
  writeProducts,
} from '@/lib/catalog';
import type { CategoryId } from '@/lib/types';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  category: z.enum(VALID_CATEGORY_IDS).optional(),
  price: z.number().int().positive().max(100000).nullable().optional(),
  mrp: z.number().int().positive().max(200000).nullable().optional(),
  inStock: z.boolean().optional(),
  hidden: z.boolean().optional(),
  imageDataUrl: z.string().min(10).max(6_000_000).optional(),
  imageUrl: z.string().min(1).max(2000).optional(),
  width: z.number().int().positive().max(5000).optional(),
  height: z.number().int().positive().max(5000).optional(),
});

async function saveUploadedImage(code: string, dataUrl: string): Promise<string> {
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) return dataUrl;
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const fileName = `${code}.${ext}`;
  const outPath = path.join(process.cwd(), 'public', 'products', fileName);
  try {
    const buffer = Buffer.from(match[2], 'base64');
    await fs.writeFile(outPath, buffer);
    return `/products/${fileName}?v=${Date.now()}`;
  } catch {
    return dataUrl;
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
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

  const products = await readProducts();
  const idx = products.findIndex((p) => p.code.toUpperCase() === normalized);
  if (idx === -1) {
    return NextResponse.json({ error: `Product ${normalized} not found` }, { status: 404 });
  }

  const current = products[idx];
  const u = parsed.data;

  const nextPrice = u.price !== undefined ? u.price : current.price;
  let nextMrp = u.mrp !== undefined ? u.mrp : current.mrp;
  if (nextPrice !== null && (nextMrp === null || nextMrp <= nextPrice)) {
    nextMrp = suggestRoundMrp(nextPrice);
  }

  const discountAmount = nextPrice !== null && nextMrp !== null ? nextMrp - nextPrice : null;
  const discountPercent =
    nextPrice !== null && nextMrp !== null && nextMrp > 0
      ? Math.round(((nextMrp - nextPrice) / nextMrp) * 100)
      : null;

  let nextImageUrl = u.imageUrl !== undefined ? u.imageUrl : current.imageUrl;
  if (u.imageDataUrl) {
    nextImageUrl = await saveUploadedImage(current.code, u.imageDataUrl);
  }

  const nextWidth = u.width ?? current.width;
  const nextHeight = u.height ?? current.height;

  const updated = {
    ...current,
    ...(u.name !== undefined ? { name: u.name.trim() } : {}),
    ...(u.category !== undefined ? { category: u.category as Exclude<CategoryId, 'all'> } : {}),
    ...(u.inStock !== undefined ? { inStock: u.inStock } : {}),
    ...(u.hidden !== undefined ? { hidden: u.hidden } : {}),
    imageUrl: nextImageUrl,
    width: nextWidth,
    height: nextHeight,
    aspectRatio: Math.round((nextWidth / nextHeight) * 1000) / 1000,
    price: nextPrice,
    mrp: nextPrice === null ? null : nextMrp,
    discountAmount,
    discountPercent,
    pricePending: nextPrice === null,
  };

  products[idx] = updated;
  const saved = await writeProducts(products);

  return NextResponse.json({
    product: updated,
    persisted: saved.persisted,
    storageMode: saved.backend,
    message: saved.message,
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  const { code } = await context.params;
  const normalized = normalizeCode(code);

  const products = await readProducts();
  const target = products.find((p) => p.code.toUpperCase() === normalized);
  if (!target) {
    return NextResponse.json({ error: `Product ${normalized} not found` }, { status: 404 });
  }

  const remaining = products.filter((p) => p.code.toUpperCase() !== normalized);
  const saved = await writeProducts(remaining);

  // Best-effort cleanup of local uploaded file
  if (target.imageUrl.startsWith('/products/')) {
    const cleanRel = target.imageUrl.split('?')[0].replace(/^\//, '');
    const filePath = path.join(process.cwd(), 'public', cleanRel);
    try {
      await fs.unlink(filePath);
    } catch {
      // ignore on read-only fs or missing file
    }
  }

  return NextResponse.json({
    deletedCode: target.code,
    remainingCount: remaining.length,
    persisted: saved.persisted,
    storageMode: saved.backend,
    message: saved.message,
  });
}
