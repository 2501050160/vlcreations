import { promises as fs } from 'fs';
import path from 'path';
import bundledCategories from '@/data/categories.json';
import { readStoreProducts, writeStoreProducts } from './store';
import type { CatalogStats, Category, Product, SortOption } from './types';

const CATEGORIES_PATH = path.join(process.cwd(), 'src', 'data', 'categories.json');

export const VALID_CATEGORY_IDS = [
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

export function normalizeCode(input: string): string {
  const cleaned = input.trim().toUpperCase();
  if (/^VLA-\d{2,4}$/.test(cleaned)) {
    const digits = cleaned.replace('VLA-', '').padStart(3, '0');
    return `VLA-${digits}`;
  }
  if (/^\d{1,3}$/.test(cleaned)) {
    return `VLA-${cleaned.padStart(3, '0')}`;
  }
  return cleaned;
}

export async function readProducts(): Promise<Product[]> {
  return readStoreProducts();
}

export async function readCategories(): Promise<Category[]> {
  try {
    const raw = await fs.readFile(CATEGORIES_PATH, 'utf-8');
    return JSON.parse(raw) as Category[];
  } catch {
    return bundledCategories as Category[];
  }
}

export async function writeProducts(products: Product[]) {
  return writeStoreProducts(products);
}

export function getNextProductCode(products: Product[]): { code: string; shortNumber: string } {
  let maxNum = 0;
  for (const p of products) {
    const m = p.code.match(/VLA-(\d+)/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = maxNum + 1;
  const shortNumber = String(next).padStart(3, '0');
  return { code: `VLA-${shortNumber}`, shortNumber };
}

export function suggestRoundMrp(price: number): number {
  return Math.max(price + 10, Math.ceil((price * 1.95) / 10) * 10);
}

export function computeStats(products: Product[], categories: Category[]): CatalogStats {
  const priced = products.filter((p) => p.price !== null && p.discountPercent !== null);
  const categorizedCount = products.filter((p) => p.category !== 'uncategorized').length;

  const categoryCounts: Record<string, number> = { all: products.length };
  for (const cat of categories) {
    categoryCounts[cat.id] = 0;
  }
  for (const p of products) {
    categoryCounts[p.category] = (categoryCounts[p.category] ?? 0) + 1;
  }

  const tierMap = new Map<number, number>();
  for (const p of priced) {
    if (p.price !== null) {
      tierMap.set(p.price, (tierMap.get(p.price) ?? 0) + 1);
    }
  }
  const priceTiers = Array.from(tierMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([price, count]) => ({ price, count }));

  const prices = priced.map((p) => p.price as number);
  const discounts = priced.map((p) => p.discountPercent as number);

  return {
    totalProducts: products.length,
    pricedCount: priced.length,
    pendingPriceCount: products.length - priced.length,
    categorizedCount,
    uncategorizedCount: products.length - categorizedCount,
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    avgDiscountPercent: discounts.length
      ? Math.round(discounts.reduce((a, b) => a + b, 0) / discounts.length)
      : 0,
    maxDiscountPercent: discounts.length ? Math.max(...discounts) : 0,
    priceTiers,
    categoryCounts,
  };
}

export interface ProductQuery {
  category?: string;
  search?: string;
  priceTier?: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  sort?: SortOption;
}

export function filterAndSortProducts(products: Product[], query: ProductQuery): Product[] {
  let result = [...products];

  if (query.category && query.category !== 'all') {
    result = result.filter((p) => p.category === query.category);
  }

  if (query.search && query.search.trim().length > 0) {
    const q = query.search.trim().toLowerCase();
    const normalized = normalizeCode(q).toLowerCase();
    result = result.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        p.code.toLowerCase() === normalized ||
        p.shortNumber.includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (p.price !== null && String(p.price) === q)
    );
  }

  if (query.priceTier !== null && query.priceTier !== undefined && !Number.isNaN(query.priceTier)) {
    result = result.filter((p) => p.price === query.priceTier);
  }

  if (query.minPrice !== null && query.minPrice !== undefined && !Number.isNaN(query.minPrice)) {
    result = result.filter((p) => p.price !== null && p.price >= (query.minPrice as number));
  }

  if (query.maxPrice !== null && query.maxPrice !== undefined && !Number.isNaN(query.maxPrice)) {
    result = result.filter((p) => p.price !== null && p.price <= (query.maxPrice as number));
  }

  const sort = query.sort ?? 'code-asc';
  result.sort((a, b) => {
    switch (sort) {
      case 'price-asc': {
        const pa = a.price ?? Number.MAX_SAFE_INTEGER;
        const pb = b.price ?? Number.MAX_SAFE_INTEGER;
        return pa !== pb ? pa - pb : a.code.localeCompare(b.code);
      }
      case 'price-desc': {
        const pa = a.price ?? -1;
        const pb = b.price ?? -1;
        return pa !== pb ? pb - pa : a.code.localeCompare(b.code);
      }
      case 'discount-desc': {
        const da = a.discountPercent ?? -1;
        const db = b.discountPercent ?? -1;
        return da !== db ? db - da : a.code.localeCompare(b.code);
      }
      case 'code-asc':
      default:
        return a.code.localeCompare(b.code);
    }
  });

  return result;
}
