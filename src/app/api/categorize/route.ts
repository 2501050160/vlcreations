import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestSession } from '@/lib/auth';
import { normalizeCode, readProducts, writeProducts } from '@/lib/catalog';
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

const bulkSchema = z.object({
  category: z.enum(validCategoryIds),
  codes: z.array(z.string().min(1)).min(1).max(200),
});

export async function POST(req: NextRequest) {
  const session = getRequestSession(req);
  if (!session.authenticated) {
    return NextResponse.json(
      { error: 'Please log in to categorize products.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const targetSet = new Set(parsed.data.codes.map(normalizeCode));
  const products = await readProducts();
  const updatedCodes: string[] = [];

  for (let i = 0; i < products.length; i++) {
    if (targetSet.has(products[i].code.toUpperCase())) {
      products[i] = {
        ...products[i],
        category: parsed.data.category as Exclude<CategoryId, 'all'>,
      };
      updatedCodes.push(products[i].code);
    }
  }

  const missingCodes = Array.from(targetSet).filter((c) => !updatedCodes.includes(c));
  const saveResult = await writeProducts(products);

  return NextResponse.json({
    updatedCount: updatedCodes.length,
    updatedCodes,
    missingCodes,
    persisted: saveResult.persisted,
    message: saveResult.message,
  });
}
