import { promises as fs } from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestAdminSession } from '@/lib/auth';
import {
  computeStats,
  getNextProductCode,
  normalizeCode,
  readCategories,
  readProducts,
  suggestRoundMrp,
  VALID_CATEGORY_IDS,
  writeProducts,
} from '@/lib/catalog';
import type { CategoryId, Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

const createProductSchema = z.object({
  code: z.string().min(1).max(20).optional(),
  name: z.string().min(1).max(120).optional(),
  category: z.enum(VALID_CATEGORY_IDS).default('hair-clip'),
  price: z.number().int().positive().max(100000).nullable().optional(),
  mrp: z.number().int().positive().max(200000).nullable().optional(),
  imageDataUrl: z.string().min(10).max(6_000_000).optional(),
  imageUrl: z.string().min(1).max(2000).optional(),
  width: z.number().int().positive().max(5000).optional(),
  height: z.number().int().positive().max(5000).optional(),
  inStock: z.boolean().optional(),
  hidden: z.boolean().optional(),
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
    // Read-only serverless filesystem: fall back to storing compact data URL directly
    return dataUrl;
  }
}

export async function GET(req: NextRequest) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  const [products, categories] = await Promise.all([readProducts(), readCategories()]);
  const stats = computeStats(products, categories);
  const next = getNextProductCode(products);

  return NextResponse.json({
    products,
    categories,
    stats,
    nextCode: next.code,
  });
}

export async function POST(req: NextRequest) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please check product fields.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const products = await readProducts();
  const data = parsed.data;

  const auto = getNextProductCode(products);
  const code = data.code?.trim() ? normalizeCode(data.code) : auto.code;
  const shortNumber = code.replace(/^VLA-/i, '').padStart(3, '0');

  if (products.some((p) => p.code.toUpperCase() === code.toUpperCase())) {
    return NextResponse.json(
      { error: `Product code ${code} already exists.` },
      { status: 409 }
    );
  }

  let finalImageUrl = data.imageUrl?.trim() ?? '';
  if (data.imageDataUrl) {
    finalImageUrl = await saveUploadedImage(code, data.imageDataUrl);
  }
  if (!finalImageUrl) {
    return NextResponse.json(
      { error: 'Please upload a product photo or provide an image URL.' },
      { status: 400 }
    );
  }

  const price = data.price ?? null;
  let mrp = data.mrp ?? null;
  if (price !== null && (mrp === null || mrp <= price)) {
    mrp = suggestRoundMrp(price);
  }
  const discountAmount = price !== null && mrp !== null ? mrp - price : null;
  const discountPercent =
    price !== null && mrp !== null && mrp > 0
      ? Math.round(((mrp - price) / mrp) * 100)
      : null;

  const width = data.width ?? 1000;
  const height = data.height ?? 1000;

  const newProduct: Product = {
    code,
    shortNumber,
    name: data.name?.trim() || `Creation ${code}`,
    originalFile: '',
    imageUrl: finalImageUrl,
    width,
    height,
    aspectRatio: Math.round((width / height) * 1000) / 1000,
    price,
    mrp: price === null ? null : mrp,
    discountAmount,
    discountPercent,
    pricePending: price === null,
    category: data.category as Exclude<CategoryId, 'all'>,
    tags: [],
    inStock: data.inStock ?? true,
    hidden: data.hidden ?? false,
  };

  products.push(newProduct);
  products.sort((a, b) => a.code.localeCompare(b.code));
  const saved = await writeProducts(products);

  return NextResponse.json(
    {
      product: newProduct,
      persisted: saved.persisted,
      storageMode: saved.backend,
      message: saved.message,
    },
    { status: 201 }
  );
}
