export type CategoryId =
  | 'all'
  | 'hair-clip'
  | 'hair-clip-extension-clips'
  | 'horizontal-hair-clip'
  | 'safety-pin'
  | 'pendant-earrings'
  | 'only-earrings'
  | 'earrings-extension'
  | 'earrings-with-extension'
  | 'hair-clip-earrings'
  | 'hair-clip-extension'
  | 'full-set'
  | 'uncategorized';

export interface Product {
  code: string;
  shortNumber: string;
  name: string;
  originalFile: string;
  imageUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
  price: number | null;
  mrp: number | null;
  discountAmount: number | null;
  discountPercent: number | null;
  pricePending: boolean;
  category: Exclude<CategoryId, 'all'>;
  tags: string[];
  inStock: boolean;
}

export interface Category {
  id: Exclude<CategoryId, 'all'>;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
  icon: string;
  count?: number;
}

export interface PriceTier {
  price: number;
  count: number;
}

export interface CatalogStats {
  totalProducts: number;
  pricedCount: number;
  pendingPriceCount: number;
  categorizedCount: number;
  uncategorizedCount: number;
  minPrice: number;
  maxPrice: number;
  avgDiscountPercent: number;
  maxDiscountPercent: number;
  priceTiers: PriceTier[];
  categoryCounts: Record<string, number>;
}

export type SortOption = 'code-asc' | 'price-asc' | 'price-desc' | 'discount-desc';
