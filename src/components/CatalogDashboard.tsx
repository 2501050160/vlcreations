'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Gem,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CatalogStats, Category, CategoryId, Product, SortOption } from '@/lib/types';
import { BulkCategorizeDrawer } from './BulkCategorizeDrawer';
import { CartDrawer, type CartItem } from './CartDrawer';
import { CategoryIcon } from './CategoryIcon';
import { CodeSheetView } from './CodeSheetView';
import { LoginModal } from './LoginModal';
import { ProductCard } from './ProductCard';
import { ProductModal } from './ProductModal';

interface CatalogDashboardProps {
  initialProducts: Product[];
  initialCategories: Category[];
  initialStats: CatalogStats;
  initialAuthenticated: boolean;
  initialUsername: string | null;
  initialPublicPricesEnabled: boolean;
}

type ViewMode = 'grid' | 'masonry' | 'sheet';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'gold' | 'emerald' | 'ink';
}

function computeLocalStats(products: Product[], categories: Category[]): CatalogStats {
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
    priceTiers: Array.from(tierMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([price, count]) => ({ price, count })),
    categoryCounts,
  };
}

export function CatalogDashboard({
  initialProducts,
  initialCategories,
  initialStats,
  initialAuthenticated,
  initialUsername,
  initialPublicPricesEnabled,
}: CatalogDashboardProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories] = useState<Category[]>(initialCategories);
  const [stats, setStats] = useState<CatalogStats>(initialStats);

  // Auth & global public-rates states
  const [isAuthenticated, setIsAuthenticated] = useState(initialAuthenticated);
  const [username, setUsername] = useState<string | null>(initialUsername);
  const [publicPricesEnabled, setPublicPricesEnabled] = useState(initialPublicPricesEnabled);
  const [loginOpen, setLoginOpen] = useState(false);

  // Key interactive states
  const [showPrices, setShowPrices] = useState(true);
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [activePriceTier, setActivePriceTier] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('code-asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const canViewPrices = isAuthenticated || publicPricesEnabled;
  const pricesVisible = canViewPrices && showPrices;

  // Load persisted client preferences cleanly
  useEffect(() => {
    try {
      const savedFavs = localStorage.getItem('vl-favorites');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
      const savedCart = localStorage.getItem('vl-cart');
      if (savedCart) {
        const parsed = JSON.parse(savedCart) as CartItem[];
        const validSet = new Set(initialProducts.map((p) => p.code));
        setCart(parsed.filter((i) => validSet.has(i.code) && i.quantity > 0));
      }
      const savedPricePref = localStorage.getItem('vl-show-prices');
      if (savedPricePref !== null) setShowPrices(savedPricePref === 'true');
    } catch {
      // ignore storage errors
    }
  }, [initialProducts]);

  const saveCart = (next: CartItem[]) => {
    setCart(next);
    try {
      localStorage.setItem('vl-cart', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const cartMap = useMemo(
    () => new Map(cart.map((item) => [item.code, item.quantity])),
    [cart]
  );

  const cartTotalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(() => {
    if (!pricesVisible) return 0;
    const pMap = new Map(products.map((p) => [p.code, p]));
    return cart.reduce((sum, item) => {
      const p = pMap.get(item.code);
      return sum + (p && p.price !== null ? p.price * item.quantity : 0);
    }, 0);
  }, [cart, products, pricesVisible]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'ink') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2400);
  }, []);

  const handleTogglePrices = () => {
    setShowPrices((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vl-show-prices', String(next));
      } catch {
        // ignore
      }
      if (!next) {
        setActivePriceTier(null);
      }
      showToast(next ? 'Prices & discounts are now visible' : 'All prices hidden — showcase mode on', next ? 'gold' : 'ink');
      return next;
    });
  };

  const handleToggleFavorite = useCallback((code: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(code);
      const next = exists ? prev.filter((c) => c !== code) : [...prev, code];
      try {
        localStorage.setItem('vl-favorites', JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast(exists ? `Removed ${code} from shortlist` : `Shortlisted ${code}`, exists ? 'ink' : 'gold');
      return next;
    });
  }, [showToast]);

  const handleAddToCart = useCallback(
    (code: string) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.code === code);
        const next = existing
          ? prev.map((i) => (i.code === code ? { ...i, quantity: i.quantity + 1 } : i))
          : [...prev, { code, quantity: 1 }];
        try {
          localStorage.setItem('vl-cart', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast(`Added ${code} to cart`, 'emerald');
    },
    [showToast]
  );

  const handleUpdateCartQty = useCallback((code: string, delta: number) => {
    setCart((prev) => {
      const next = prev
        .map((i) => (i.code === code ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0);
      try {
        localStorage.setItem('vl-cart', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleRemoveCartItem = useCallback(
    (code: string) => {
      setCart((prev) => {
        const next = prev.filter((i) => i.code !== code);
        try {
          localStorage.setItem('vl-cart', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast(`Removed ${code} from cart`, 'ink');
    },
    [showToast]
  );

  const handleClearCart = useCallback(() => {
    saveCart([]);
    showToast('Cart cleared', 'ink');
  }, [showToast]);

  const handleCopyCode = useCallback(
    (code: string) => {
      navigator.clipboard?.writeText(code).catch(() => {});
      showToast(`Copied ${code} to clipboard`, 'emerald');
    },
    [showToast]
  );

  const handleRefreshFromApi = useCallback(async (silent = false) => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products);
        setStats(data.stats);
        setIsAuthenticated(Boolean(data.authenticated));
        setUsername(data.username ?? null);
        if (typeof data.publicPricesEnabled === 'boolean') {
          setPublicPricesEnabled(data.publicPricesEnabled);
        }
        if (!silent) showToast('Catalog synced with backend API', 'emerald');
      }
    } catch {
      if (!silent) showToast('Could not reach backend API', 'ink');
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  const handleLoginSuccess = useCallback(
    async (loggedInUser: string) => {
      setLoginOpen(false);
      setIsAuthenticated(true);
      setUsername(loggedInUser);
      setShowPrices(true);
      await handleRefreshFromApi(true);
      showToast(`Welcome ${loggedInUser}! Prices are now unlocked`, 'gold');
    },
    [handleRefreshFromApi, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setIsAuthenticated(false);
    setUsername(null);
    setActivePriceTier(null);
    setDrawerOpen(false);
    setSortBy('code-asc');
    if (viewMode === 'sheet') setViewMode('grid');
    await handleRefreshFromApi(true);
    showToast('Logged out — prices are hidden again', 'ink');
  }, [handleRefreshFromApi, showToast, viewMode]);

  const handleProductUpdated = useCallback(
    (updated: Product, persisted: boolean, message?: string) => {
      setProducts((prev) => {
        const next = prev.map((p) => (p.code === updated.code ? updated : p));
        setStats(computeLocalStats(next, categories));
        return next;
      });
      showToast(
        persisted
          ? `Saved ${updated.code}`
          : message ?? `Updated ${updated.code} for this session`,
        persisted ? 'emerald' : 'gold'
      );
    },
    [categories, showToast]
  );

  const handleBulkAssigned = useCallback(
    (
      category: Exclude<CategoryId, 'all'>,
      updatedCodes: string[],
      persisted: boolean,
      message?: string
    ) => {
      const set = new Set(updatedCodes);
      setProducts((prev) => {
        const next = prev.map((p) => (set.has(p.code) ? { ...p, category } : p));
        setStats(computeLocalStats(next, categories));
        return next;
      });
      const catLabel = categories.find((c) => c.id === category)?.label ?? category;
      setDrawerOpen(false);
      setActiveCategory(category);
      showToast(
        persisted
          ? `Moved ${updatedCodes.length} item${updatedCodes.length === 1 ? '' : 's'} to ${catLabel}`
          : message ?? `Moved ${updatedCodes.length} items to ${catLabel} (session)`,
        persisted ? 'emerald' : 'gold'
      );
    },
    [categories, showToast]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (activeCategory !== 'all') {
      result = result.filter((p) => p.category === activeCategory);
    }

    if (onlyFavorites) {
      const favSet = new Set(favorites);
      result = result.filter((p) => favSet.has(p.code));
    }

    if (pricesVisible && activePriceTier !== null) {
      result = result.filter((p) => p.price === activePriceTier);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (p) =>
          p.code.toLowerCase().includes(q) ||
          p.shortNumber.includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (pricesVisible && p.price !== null && String(p.price) === q)
      );
    }

    result.sort((a, b) => {
      if (!canViewPrices) {
        return a.code.localeCompare(b.code);
      }
      switch (sortBy) {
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
  }, [products, activeCategory, onlyFavorites, favorites, pricesVisible, canViewPrices, activePriceTier, searchQuery, sortBy]);

  const selectedIndex = useMemo(
    () => (selectedCode ? filteredProducts.findIndex((p) => p.code === selectedCode) : -1),
    [selectedCode, filteredProducts]
  );
  const selectedProduct = selectedIndex >= 0 ? filteredProducts[selectedIndex] : null;

  const activeCategoryMeta =
    activeCategory === 'all' ? undefined : categoryMap.get(activeCategory);

  const hasActiveFilters =
    activeCategory !== 'all' || activePriceTier !== null || searchQuery.trim().length > 0 || onlyFavorites;

  const resetFilters = () => {
    setActiveCategory('all');
    setActivePriceTier(null);
    setSearchQuery('');
    setOnlyFavorites(false);
    setSortBy('code-asc');
  };

  return (
    <div className="relative min-h-screen overflow-x-clip pb-24 sm:pb-20">
      {/* Decorative soft floating ambient glows */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <motion.div
          animate={{ y: [0, -24, 0], x: [0, 14, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-champagne-200/45 blur-3xl"
        />
        <motion.div
          animate={{ y: [0, 20, 0], x: [0, -18, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -right-24 top-20 h-[28rem] w-[28rem] rounded-full bg-rosewood-200/40 blur-3xl"
        />
        <motion.div
          animate={{ y: [0, -18, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-10 left-1/3 h-80 w-80 rounded-full bg-champagne-100/60 blur-3xl"
        />
      </div>

      {/* HERO SECTION */}
      <header className="relative mx-auto max-w-7xl px-3 pb-4 pt-4 sm:px-6 sm:pb-6 sm:pt-10 lg:px-8">
        <div className="relative overflow-hidden rounded-[24px] border border-[#e9decb] bg-[#fffdf9]/82 px-4 py-6 shadow-glass backdrop-blur-xl sm:rounded-[32px] sm:px-10 sm:py-11">
          {/* Delicate rotating filigree accent */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-dashed border-champagne-300/60 animate-spin-slow" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-rosewood-200/60" />

          <div className="relative flex flex-col justify-between gap-6 sm:gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-1.5 rounded-full border border-champagne-300/80 bg-champagne-100/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne-600 sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.2em]"
              >
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                Handcrafted Atelier Lookbook
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08 }}
                className="mt-3 font-serif text-4xl font-bold leading-[0.98] tracking-tight text-ink-900 sm:mt-4 sm:text-5xl lg:text-6xl"
              >
                VL <span className="gold-gradient-text">Creations</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16 }}
                className="mt-3 max-w-xl text-sm leading-relaxed text-ink-600 sm:text-[15px]"
              >
                Curated festive pendants, kundan hair clips, jhumkas &amp; paired sets. Every creation carries a unique{' '}
                <span className="rounded bg-champagne-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-champagne-600">
                  VLA-XXX
                </span>{' '}
                code — click any badge to copy it for quick categorization.
              </motion.p>

              {/* Hero Primary Action Buttons — Login (+ price toggle if admin enabled public rates) */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.24 }}
                className="mt-6 flex flex-wrap items-center gap-3"
              >
                {!isAuthenticated ? (
                  <>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setLoginOpen(true)}
                      className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-full bg-gradient-to-r from-[#2e2622] to-[#4a3b33] px-6 py-3 text-sm font-semibold text-white shadow-gold transition hover:from-champagne-600 hover:to-champagne-500"
                    >
                      <LogIn className="h-4 w-4 text-champagne-300" />
                      <span>Login</span>
                    </motion.button>
                    {publicPricesEnabled && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={handleTogglePrices}
                        className="inline-flex items-center gap-2 rounded-full border border-[#e3d4bc] bg-white px-4 py-3 text-sm font-semibold text-ink-800 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100/60"
                      >
                        {showPrices ? <EyeOff className="h-4 w-4 text-champagne-600" /> : <Eye className="h-4 w-4 text-champagne-600" />}
                        <span>{showPrices ? 'Hide Prices' : 'Show Prices'}</span>
                      </motion.button>
                    )}
                  </>
                ) : (
                  <>
                    {/* STAR BUTTON: Show / Hide ALL Prices */}
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={handleTogglePrices}
                      className={`relative inline-flex items-center gap-2.5 overflow-hidden rounded-full px-5 py-3 text-sm font-semibold shadow-gold transition-colors duration-300 ${
                        showPrices
                          ? 'bg-gradient-to-r from-[#2e2622] to-[#4a3b33] text-white'
                          : 'border border-champagne-400 bg-gradient-to-r from-champagne-100 to-rosewood-100 text-ink-900'
                      }`}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={showPrices ? 'eye-off' : 'eye-on'}
                          initial={{ opacity: 0, rotate: -30, scale: 0.7 }}
                          animate={{ opacity: 1, rotate: 0, scale: 1 }}
                          exit={{ opacity: 0, rotate: 30, scale: 0.7 }}
                          transition={{ duration: 0.2 }}
                          className="flex items-center"
                        >
                          {showPrices ? <EyeOff className="h-4 w-4 text-champagne-300" /> : <Eye className="h-4 w-4 text-champagne-600" />}
                        </motion.span>
                      </AnimatePresence>
                      <span>{showPrices ? 'Hide All Prices' : 'Show All Prices'}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setDrawerOpen(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#e3d4bc] bg-white px-4 py-3 text-sm font-semibold text-ink-800 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100/60"
                    >
                      <Layers className="h-4 w-4 text-champagne-600" />
                      Categorize Codes
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setViewMode((m) => (m === 'sheet' ? 'grid' : 'sheet'))}
                      className="inline-flex items-center gap-2 rounded-full border border-[#e3d4bc] bg-white px-4 py-3 text-sm font-semibold text-ink-700 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100/60"
                    >
                      <List className="h-4 w-4 text-rosewood-500" />
                      {viewMode === 'sheet' ? 'Back to Gallery' : 'VLA Code Sheet'}
                    </motion.button>

                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 py-1.5 pl-3 pr-1.5 text-xs font-semibold text-emerald-800">
                      <User className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{username ?? 'user'}</span>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="ml-1 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-700 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <LogOut className="h-3 w-3" />
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </motion.div>
            </div>

            {/* Live KPI Cards */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22 }}
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:w-[340px] lg:grid-cols-2"
            >
              <div className="rounded-2xl border border-[#ece1cf] bg-white/90 p-3.5 shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
                  Total Pieces
                </p>
                <p className="mt-1 font-serif text-3xl font-bold leading-none text-ink-900">
                  {stats.totalProducts}
                </p>
                <p className="mt-1 text-[11px] font-medium text-champagne-600">
                  VLA-001 – VLA-{String(stats.totalProducts).padStart(3, '0')}
                </p>
              </div>

              <AnimatePresence mode="wait">
                {pricesVisible ? (
                  <motion.div
                    key="kpi-starting"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl border border-[#ece1cf] bg-gradient-to-br from-[#fdf8ee] to-white p-3.5 shadow-sm"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
                      Starting From
                    </p>
                    <p className="mt-1 font-serif text-3xl font-bold leading-none text-ink-900">
                      ₹{stats.minPrice}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-rosewood-500">
                      Up to ₹{stats.maxPrice}
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="kpi-shortlist"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl border border-[#ece1cf] bg-gradient-to-br from-rosewood-100/50 to-white p-3.5 shadow-sm"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
                      Shortlisted
                    </p>
                    <p className="mt-1 font-serif text-3xl font-bold leading-none text-ink-900">
                      {favorites.length}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-rosewood-500">
                      Saved favorites
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {pricesVisible ? (
                  <motion.div
                    key="kpi-discount"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl border border-[#ece1cf] bg-gradient-to-br from-rosewood-100/45 to-white p-3.5 shadow-sm"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
                      Avg Discount
                    </p>
                    <p className="mt-1 font-serif text-3xl font-bold leading-none text-rosewood-500">
                      {stats.avgDiscountPercent}%
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      Up to {stats.maxDiscountPercent}% off
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="kpi-mode"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl border border-[#ece1cf] bg-white/90 p-3.5 shadow-sm"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
                      {canViewPrices ? 'View Mode' : 'Prices'}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 font-serif text-2xl font-bold leading-tight text-ink-900">
                      {!canViewPrices && <Lock className="h-4 w-4 text-champagne-500" />}
                      {canViewPrices ? 'Gallery' : 'Locked'}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-champagne-600">
                      {canViewPrices ? 'Prices hidden' : 'Login to view'}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="rounded-2xl border border-[#ece1cf] bg-white/90 p-3.5 shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
                  Categorized
                </p>
                <p className="mt-1 font-serif text-3xl font-bold leading-none text-ink-900">
                  {stats.categorizedCount}
                  <span className="font-sans text-sm font-medium text-ink-400">
                    /{stats.totalProducts}
                  </span>
                </p>
                <p className="mt-1 text-[11px] font-medium text-ink-500">
                  {stats.pendingPriceCount > 0 && pricesVisible
                    ? `${stats.pendingPriceCount} rate TBD`
                    : `${categories.length - 1} collections`}
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </header>

      {/* STICKY FROSTED TOOLBAR */}
      <div className="sticky top-0 z-30 border-b border-[#e9decb]/80 glass-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5">
            {/* Search input */}
            <div className="relative w-full sm:max-w-md sm:min-w-[200px] sm:flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pricesVisible ? 'Search VLA code or price (e.g. 005, 49)...' : 'Search VLA code (e.g. VLA-005)...'}
                className="w-full rounded-full border border-[#e3d4bc] bg-white/95 py-2 pl-10 pr-9 text-base text-ink-900 placeholder:text-ink-400 shadow-sm outline-none transition focus:border-champagne-500 focus:ring-2 focus:ring-champagne-200/60 sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-ink-400 hover:bg-ivory-200 hover:text-ink-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Right controls */}
            <div className="flex flex-wrap items-center gap-2">
              {!isAuthenticated ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setLoginOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink-800 bg-ink-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-champagne-600 hover:border-champagne-600"
                >
                  <LogIn className="h-3.5 w-3.5 text-champagne-300" />
                  <span>Login</span>
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={handleTogglePrices}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    showPrices
                      ? 'border-ink-800 bg-ink-900 text-white shadow-sm hover:bg-ink-800'
                      : 'border-champagne-400 bg-champagne-100 text-champagne-600 shadow-sm hover:bg-champagne-200/80'
                  }`}
                >
                  {showPrices ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{showPrices ? 'Hide Prices' : 'Show Prices'}</span>
                  <span className="sm:hidden">{showPrices ? 'Prices Off' : 'Prices On'}</span>
                </motion.button>
              )}

              {/* Order Cart button */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setCartOpen(true)}
                title="Open order cart"
                className={`relative inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                  cartTotalCount > 0
                    ? 'border-emerald-300 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                    : 'border-[#e3d4bc] bg-white text-ink-700 hover:border-emerald-300 hover:text-emerald-700'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span className="font-mono">{cartTotalCount}</span>
              </motion.button>

              {/* Favorites filter */}
              <button
                type="button"
                onClick={() => setOnlyFavorites((v) => !v)}
                title="Show shortlisted items"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                  onlyFavorites
                    ? 'border-rose-300 bg-rose-50 text-rose-600'
                    : 'border-[#e3d4bc] bg-white text-ink-600 hover:border-rose-200 hover:text-rose-500'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-rose-500' : ''}`} />
                <span className="font-mono">{favorites.length}</span>
              </button>

              {/* Sort dropdown — visible when rates are accessible */}
              {canViewPrices && (
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort products"
                  className="rounded-full border border-[#e3d4bc] bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 shadow-sm outline-none transition hover:border-champagne-400 focus:border-champagne-500"
                >
                  <option value="code-asc">Sort: VLA Code</option>
                  {pricesVisible && <option value="price-asc">Price: Low → High</option>}
                  {pricesVisible && <option value="price-desc">Price: High → Low</option>}
                  {pricesVisible && <option value="discount-desc">Biggest Discount</option>}
                </select>
              )}

              {/* View Mode Segmented Switch (visible on mobile too!) */}
              <div className="flex items-center rounded-full border border-[#e3d4bc] bg-white p-0.5 shadow-sm sm:p-1">
                {(isAuthenticated
                  ? ([
                      { id: 'grid', icon: LayoutGrid, label: 'Grid' },
                      { id: 'masonry', icon: Gem, label: 'Editorial' },
                      { id: 'sheet', icon: List, label: 'Codes' },
                    ] as const)
                  : ([
                      { id: 'grid', icon: LayoutGrid, label: 'Grid' },
                      { id: 'masonry', icon: Gem, label: 'Editorial' },
                    ] as const)
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = viewMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setViewMode(mode.id)}
                      title={mode.label}
                      className={`relative flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active ? 'text-ink-900' : 'text-ink-400 hover:text-ink-700'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="viewModePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-champagne-100 ring-1 ring-champagne-300/80"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10 hidden md:inline">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Refresh backend button */}
              <button
                type="button"
                onClick={() => handleRefreshFromApi(false)}
                title="Sync from backend API"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e3d4bc] bg-white text-ink-500 shadow-sm transition hover:border-champagne-400 hover:text-champagne-600"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Animated Category Filter Pills (wrapped cleanly across lines, no scrolling needed) */}
          <div className="flex flex-wrap items-center gap-1.5 pb-1 sm:gap-2">
            {[
              { id: 'all' as CategoryId, label: 'All Creations', icon: 'all', count: stats.categoryCounts.all ?? products.length },
              ...categories.map((c) => ({
                id: c.id as CategoryId,
                label: c.shortLabel,
                icon: c.icon,
                count: stats.categoryCounts[c.id] ?? 0,
              })),
            ].map((pill) => {
              const active = activeCategory === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActiveCategory(pill.id)}
                  className={`relative inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    active
                      ? 'border-champagne-500 text-white'
                      : 'border-[#e6dac6] bg-white/90 text-ink-600 hover:border-champagne-300 hover:text-ink-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeCategoryPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#2e2622] to-[#514138] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center">
                    <CategoryIcon icon={pill.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span className="relative z-10">{pill.label}</span>
                  <span
                    className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                      active ? 'bg-white/20 text-champagne-100' : 'bg-ivory-200 text-ink-500'
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        {/* Price-Tier Quick Filter Ribbon (visible only when logged in & prices shown!) */}
        <AnimatePresence initial={false}>
          {pricesVisible && stats.priceTiers.length > 0 && (
            <motion.div
              key="price-tier-ribbon"
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 20 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-[#ece1cf] bg-white/75 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
                <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-[11px] font-semibold uppercase tracking-widest text-champagne-600">
                  <Tag className="h-3.5 w-3.5" />
                  Rate Tier
                </span>
                <button
                  type="button"
                  onClick={() => setActivePriceTier(null)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    activePriceTier === null
                      ? 'bg-champagne-500 text-white shadow-sm'
                      : 'bg-ivory-200/80 text-ink-600 hover:bg-champagne-100'
                  }`}
                >
                  All Rates
                </button>
                {stats.priceTiers.map((tier) => {
                  const active = activePriceTier === tier.price;
                  return (
                    <button
                      key={tier.price}
                      type="button"
                      onClick={() => setActivePriceTier(active ? null : tier.price)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? 'bg-ink-900 text-white shadow-sm'
                          : 'bg-ivory-100 text-ink-700 ring-1 ring-[#e6dac6] hover:bg-champagne-100'
                      }`}
                    >
                      ₹{tier.price}
                      <span className={`font-mono text-[10px] ${active ? 'text-champagne-200' : 'text-ink-400'}`}>
                        ({tier.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Results Meta Line */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-2xl font-bold text-ink-900">
              {activeCategoryMeta ? activeCategoryMeta.label : 'All Creations'}
            </h2>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-ink-500 ring-1 ring-[#e6dac6]">
              {filteredProducts.length} shown
            </span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-full bg-rosewood-100 px-3 py-1 text-xs font-semibold text-rosewood-500 transition hover:bg-rosewood-200"
            >
              <X className="h-3 w-3" />
              Clear filters
            </button>
          )}
        </div>

        {/* Product Views */}
        <AnimatePresence mode="wait">
          {filteredProducts.length === 0 ? (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex flex-col items-center justify-center rounded-[28px] border border-dashed border-[#dccbb0] bg-[#fffdf9]/85 px-6 py-16 text-center shadow-sm"
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-champagne-100 to-rosewood-100 text-champagne-600 shadow-sm"
              >
                <CategoryIcon icon={activeCategoryMeta?.icon ?? 'sparkles'} className="h-7 w-7" />
              </motion.div>
              <h3 className="mt-5 font-serif text-3xl font-bold text-ink-900">
                {activeCategory !== 'all' && activeCategory !== 'uncategorized'
                  ? `${activeCategoryMeta?.label} awaits your codes`
                  : 'No matching creations'}
              </h3>
              <p className="mt-2 max-w-md text-sm text-ink-500">
                {activeCategory !== 'all' && activeCategory !== 'uncategorized'
                  ? `Share the VLA numbers (e.g. "001, 004, 012") in the next prompt or use the Quick Categorize button right now to fill this collection.`
                  : 'Try clearing your search or price filter to explore all VL Creations.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {isAuthenticated && activeCategory !== 'all' && activeCategory !== 'uncategorized' && (
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full bg-ink-900 px-5 py-2.5 text-xs font-semibold text-white shadow-md transition hover:bg-champagne-600"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Assign VLA Codes Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full border border-[#e3d4bc] bg-white px-5 py-2.5 text-xs font-semibold text-ink-700 transition hover:bg-ivory-200"
                >
                  View All {stats.totalProducts} Items
                </button>
              </div>
            </motion.div>
          ) : viewMode === 'sheet' && isAuthenticated ? (
            <CodeSheetView
              key="code-sheet"
              products={filteredProducts}
              categories={categories}
              isAuthenticated={isAuthenticated}
              showPrices={pricesVisible}
              onOpen={(p) => setSelectedCode(p.code)}
              onCopyCode={handleCopyCode}
            />
          ) : (
            <motion.div
              key={`gallery-${viewMode}`}
              layout
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4'
                  : 'columns-2 gap-2.5 space-y-2.5 sm:gap-5 sm:space-y-5 md:columns-3 lg:columns-4'
              }
            >
              <AnimatePresence mode="popLayout">
                {filteredProducts.map((product, index) => (
                  <div
                    key={product.code}
                    className={viewMode === 'masonry' ? 'break-inside-avoid' : ''}
                  >
                    <ProductCard
                      product={product}
                      index={index}
                      showPrices={pricesVisible}
                      isFavorite={favorites.includes(product.code)}
                      cartQty={cartMap.get(product.code) ?? 0}
                      categoryMeta={categoryMap.get(product.category)}
                      layoutMode={viewMode === 'sheet' ? 'grid' : viewMode}
                      onOpen={(p) => setSelectedCode(p.code)}
                      onCopyCode={handleCopyCode}
                      onToggleFavorite={handleToggleFavorite}
                      onAddToCart={handleAddToCart}
                    />
                  </div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="mx-auto mt-16 max-w-7xl border-t border-[#e9decb] px-4 pt-8 text-center sm:px-6 lg:px-8">
        <p className="font-serif text-xl font-bold text-ink-900">
          VL <span className="gold-gradient-text">Creations</span>
        </p>
        <p className="mt-1.5 text-xs font-medium text-ink-600">
          Lankelapalem Junction, Visakhapatnam, Andhra Pradesh
        </p>
        <p className="mt-1 text-[11px] text-ink-400">
          WhatsApp:{' '}
          <a
            href="https://wa.me/919849899577"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 hover:underline"
          >
            +91 98498 99577
          </a>
          {' · '}
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 font-medium text-ink-400 transition hover:text-champagne-600"
          >
            <ShieldCheck className="h-3 w-3" />
            Admin
          </Link>
        </p>
      </footer>

      {/* Product Detail Lightbox Modal */}
      <ProductModal
        product={selectedProduct}
        categories={categories}
        isAuthenticated={isAuthenticated}
        canViewPrices={canViewPrices}
        showPrices={pricesVisible}
        isFavorite={selectedProduct ? favorites.includes(selectedProduct.code) : false}
        cartQty={selectedProduct ? cartMap.get(selectedProduct.code) ?? 0 : 0}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredProducts.length - 1}
        onClose={() => setSelectedCode(null)}
        onPrev={() => {
          if (selectedIndex > 0) setSelectedCode(filteredProducts[selectedIndex - 1].code);
        }}
        onNext={() => {
          if (selectedIndex < filteredProducts.length - 1) {
            setSelectedCode(filteredProducts[selectedIndex + 1].code);
          }
        }}
        onCopyCode={handleCopyCode}
        onToggleFavorite={handleToggleFavorite}
        onAddToCart={handleAddToCart}
        onUpdateCartQty={handleUpdateCartQty}
        onOpenCart={() => setCartOpen(true)}
        onRequestLogin={() => setLoginOpen(true)}
        onProductUpdated={handleProductUpdated}
      />

      {/* Order Cart & WhatsApp Quotation Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        categories={categories}
        isAuthenticated={isAuthenticated}
        publicPricesEnabled={publicPricesEnabled}
        showPrices={pricesVisible}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onSent={(msg) => showToast(msg, 'emerald')}
      />

      {/* Floating Bottom Cart Bar (appears whenever cart has items) */}
      <AnimatePresence>
        {cartTotalCount > 0 && !cartOpen && !selectedProduct && (
          <motion.button
            key="floating-cart-bar"
            type="button"
            initial={{ opacity: 0, y: 36, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            onClick={() => setCartOpen(true)}
            className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100vw-1.5rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-full bg-gradient-to-r from-[#1a7f42] via-[#1f964e] to-[#25D366] px-4 py-3 text-white shadow-2xl transition hover:brightness-105 sm:bottom-6"
          >
            <span className="inline-flex items-center gap-2 text-xs font-bold sm:text-sm">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
                <ShoppingBag className="h-3.5 w-3.5" />
              </span>
              {cartTotalCount} item{cartTotalCount === 1 ? '' : 's'} in cart
              {pricesVisible && cartSubtotal > 0 && (
                <span className="font-mono text-emerald-100">• ₹{cartSubtotal}</span>
              )}
            </span>
            <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              Order →
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bulk Categorize Slide-Over Drawer (authenticated only) */}
      <BulkCategorizeDrawer
        open={isAuthenticated && drawerOpen}
        products={products}
        categories={categories}
        initialCategory={activeCategory === 'all' ? 'hair-clip' : activeCategory}
        onClose={() => setDrawerOpen(false)}
        onAssigned={handleBulkAssigned}
      />

      {/* Member Login Modal */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className={`fixed left-1/2 z-[80] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-ink-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md ${
              cartTotalCount > 0 && !cartOpen && !selectedProduct ? 'bottom-20 sm:bottom-24' : 'bottom-5 sm:bottom-6'
            }`}
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                toast.tone === 'emerald'
                  ? 'text-emerald-400'
                  : toast.tone === 'gold'
                    ? 'text-champagne-300'
                    : 'text-white/75'
              }`}
            />
            <span className="whitespace-nowrap">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
