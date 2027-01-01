'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Loader2,
  Lock,
  Minus,
  Plus,
  Save,
  ShoppingBag,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { Category, CategoryId, Product } from '@/lib/types';

interface ProductModalProps {
  product: Product | null;
  categories: Category[];
  isAuthenticated: boolean;
  canViewPrices: boolean;
  showPrices: boolean;
  isFavorite: boolean;
  cartQty: number;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCopyCode: (code: string) => void;
  onToggleFavorite: (code: string) => void;
  onAddToCart: (code: string) => void;
  onUpdateCartQty: (code: string, delta: number) => void;
  onOpenCart: () => void;
  onRequestLogin: () => void;
  onProductUpdated: (updated: Product, persisted: boolean, message?: string) => void;
}

export function ProductModal({
  product,
  categories,
  isAuthenticated,
  canViewPrices,
  showPrices,
  isFavorite,
  cartQty,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onCopyCode,
  onToggleFavorite,
  onAddToCart,
  onUpdateCartQty,
  onOpenCart,
  onRequestLogin,
  onProductUpdated,
}: ProductModalProps) {
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState<Exclude<CategoryId, 'all'>>('uncategorized');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftMrp, setDraftMrp] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (product) {
      setZoomed(false);
      setEditing(false);
      setError(null);
      setDraftName(product.name);
      setDraftCategory(product.category);
      setDraftPrice(product.price !== null ? String(product.price) : '');
      setDraftMrp(product.mrp !== null ? String(product.mrp) : '');
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [product, hasPrev, hasNext, onClose, onPrev, onNext]);

  const handleCopy = () => {
    if (!product) return;
    onCopyCode(product.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSaving(true);
    setError(null);
    try {
      const priceVal = draftPrice.trim() ? parseInt(draftPrice.trim(), 10) : null;
      const mrpVal = draftMrp.trim() ? parseInt(draftMrp.trim(), 10) : null;

      if (priceVal !== null && (Number.isNaN(priceVal) || priceVal <= 0)) {
        setError('Please enter a valid positive sale price.');
        setSaving(false);
        return;
      }
      if (mrpVal !== null && (Number.isNaN(mrpVal) || mrpVal <= 0)) {
        setError('Please enter a valid positive MRP.');
        setSaving(false);
        return;
      }

      const res = await fetch(`/api/products/${encodeURIComponent(product.code)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: draftName.trim() || product.name,
          category: draftCategory,
          price: priceVal,
          mrp: mrpVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not save changes.');
      } else {
        onProductUpdated(data.product, Boolean(data.persisted), data.message);
        setEditing(false);
      }
    } catch {
      setError('Network error while saving changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1e1916]/55 p-0 backdrop-blur-md sm:items-center sm:p-6"
        >
          {/* Prev / Next arrows */}
          {hasPrev && (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              aria-label="Previous product"
              className="fixed left-3 top-1/2 z-[60] hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-[#fffdf9]/90 text-ink-900 shadow-glass backdrop-blur-md transition hover:scale-105 hover:bg-champagne-100 md:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </motion.button>
          )}
          {hasNext && (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              aria-label="Next product"
              className="fixed right-3 top-1/2 z-[60] hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-[#fffdf9]/90 text-ink-900 shadow-glass backdrop-blur-md transition hover:scale-105 hover:bg-champagne-100 md:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </motion.button>
          )}

          <motion.div
            key={product.code}
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative grid max-h-[94dvh] w-full max-w-4xl grid-cols-1 overflow-hidden rounded-t-[28px] border border-[#e9decb] bg-[#fffdf9] shadow-2xl sm:rounded-[28px] md:grid-cols-[1.15fr_1fr]"
          >
            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#e9decb] bg-[#fffdf9]/90 text-ink-600 backdrop-blur transition hover:rotate-90 hover:border-champagne-300 hover:text-ink-900"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Image Panel */}
            <div className="relative flex h-[42dvh] min-h-[250px] items-center justify-center overflow-hidden bg-white sm:h-[46dvh] md:h-auto md:min-h-[520px]">
              <motion.div
                animate={{ scale: zoomed ? 1.85 : 1 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => setZoomed((z) => !z)}
                className="relative h-full w-full min-h-[250px] cursor-zoom-in md:min-h-[520px]"
              >
                <Image
                  src={product.imageUrl}
                  alt={`VL Creations ${product.code}`}
                  fill
                  sizes="(max-width: 768px) 100vw, 55vw"
                  className="object-contain p-3 sm:p-5"
                />
              </motion.div>

              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="absolute bottom-4 left-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-[#fffdf9]/90 px-3 py-1.5 text-xs font-medium text-ink-700 shadow-sm backdrop-blur transition hover:bg-white"
              >
                {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                {zoomed ? 'Reset Zoom' : 'Zoom Photo'}
              </button>

              {showPrices && product.discountPercent !== null && (
                <div className="absolute left-4 top-4 z-10 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#a6564e] to-[#c97b73] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-md">
                  <Sparkles className="h-3 w-3" />
                  {product.discountPercent}% OFF
                </div>
              )}

              {/* Mobile prev/next controls */}
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5 md:hidden">
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={onPrev}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fffdf9]/90 text-ink-800 shadow disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={onNext}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fffdf9]/90 text-ink-800 shadow disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Details Panel */}
            <div className="flex max-h-[52dvh] flex-col overflow-y-auto p-5 pb-8 sm:p-8 md:max-h-[92vh]">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-champagne-300 bg-champagne-100/80 px-3 py-1 font-mono text-xs font-bold tracking-wider text-champagne-600 transition hover:bg-champagne-200/70"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? `Copied ${product.code}` : product.code}
                </button>
                <span className="rounded-full bg-ivory-200 px-2.5 py-1 font-mono text-[11px] font-medium text-ink-500">
                  #{product.shortNumber}
                </span>
              </div>

              <h2 className="mt-4 font-serif text-3xl font-bold leading-tight text-ink-900">
                {product.name}
              </h2>

              {/* Price showcase (locked behind login unless admin enabled public rates) */}
              <AnimatePresence mode="wait">
                {!canViewPrices ? (
                  <motion.div
                    key="modal-price-locked"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-[#ebd8b7] bg-gradient-to-br from-[#fdf8ee] to-[#f8ede5] p-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-champagne-600 shadow-sm">
                        <Lock className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-ink-800">
                          Prices are locked
                        </p>
                        <p className="text-[11px] text-ink-500">
                          Log in to view offer rate &amp; discount
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestLogin();
                      }}
                      className="shrink-0 rounded-full bg-ink-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-champagne-600"
                    >
                      Login
                    </button>
                  </motion.div>
                ) : showPrices ? (
                  <motion.div
                    key="modal-price"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-5 rounded-2xl border border-[#ebd8b7] bg-gradient-to-br from-[#fdf8ee] to-[#f8ede5] p-4">
                      {product.price !== null && product.mrp !== null ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-champagne-600">
                              Special Offer Price
                            </p>
                            <div className="mt-1 flex items-baseline gap-2.5">
                              <span className="font-serif text-4xl font-bold leading-none text-ink-900">
                                ₹{product.price}
                              </span>
                              <span className="text-lg font-medium text-ink-400 line-through decoration-rosewood-400">
                                ₹{product.mrp}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                              Save ₹{product.discountAmount}
                            </span>
                            <p className="mt-1 text-[11px] font-medium text-rosewood-500">
                              {product.discountPercent}% off MRP
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-champagne-600">
                              Unpriced Item
                            </p>
                            <p className="mt-1 font-serif text-xl font-semibold text-ink-800">
                              Price on request
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="rounded-full bg-ink-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-champagne-600"
                          >
                            Set Price
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="modal-price-hidden"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-5 rounded-2xl border border-dashed border-[#dfd3bf] bg-ivory-100 px-4 py-3 text-xs font-medium text-ink-500"
                  >
                    Prices are currently hidden. Click <strong>Show Prices</strong> in the toolbar to reveal rates and discounts.
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Add to Cart / Quantity action row */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {cartQty > 0 ? (
                  <>
                    <div className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 p-1">
                      <button
                        type="button"
                        onClick={() => onUpdateCartQty(product.code, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink-800 shadow-sm transition hover:bg-emerald-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-9 text-center font-mono text-sm font-bold text-emerald-800">
                        {cartQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateCartQty(product.code, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink-800 shadow-sm transition hover:bg-emerald-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCart();
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#1a7f42] to-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-105"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      View Cart &amp; Order
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddToCart(product.code)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#1a7f42] to-[#25D366] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-105"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart for WhatsApp Order
                  </button>
                )}
              </div>

              {/* Category chip */}
              <div className="mt-5 flex items-center justify-between border-t border-ivory-200 pt-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-400">
                    Category
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-800">
                    {categories.find((c) => c.id === product.category)?.label ?? 'Uncategorized'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(product.code)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      isFavorite
                        ? 'border-rose-200 bg-rose-50 text-rose-600'
                        : 'border-[#e6dac6] bg-white text-ink-600 hover:border-rose-200 hover:text-rose-500'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-rose-500' : ''}`} />
                    {isFavorite ? 'Shortlisted' : 'Shortlist'}
                  </button>
                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => setEditing((v) => !v)}
                      className="rounded-full border border-[#e6dac6] bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:border-champagne-400 hover:bg-champagne-100/60"
                    >
                      {editing ? 'Cancel' : 'Edit Details'}
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Studio Edit Form */}
              <AnimatePresence initial={false}>
                {isAuthenticated && editing && (
                  <motion.form
                    onSubmit={handleSave}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 space-y-3 overflow-hidden rounded-2xl border border-[#e9decb] bg-ivory-100 p-4"
                  >
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                        Product Name
                      </label>
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#dfd3bf] bg-white px-3 py-2 text-base text-ink-900 outline-none focus:border-champagne-500 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                        Category
                      </label>
                      <select
                        value={draftCategory}
                        onChange={(e) => setDraftCategory(e.target.value as Exclude<CategoryId, 'all'>)}
                        className="mt-1 w-full rounded-xl border border-[#dfd3bf] bg-white px-3 py-2 text-base text-ink-900 outline-none focus:border-champagne-500 sm:text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                          Sale Price (₹)
                        </label>
                        <input
                          type="number"
                          min={1}
                          placeholder="e.g. 99"
                          value={draftPrice}
                          onChange={(e) => setDraftPrice(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#dfd3bf] bg-white px-3 py-2 text-base text-ink-900 outline-none focus:border-champagne-500 sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                          Original MRP (₹)
                        </label>
                        <input
                          type="number"
                          min={1}
                          placeholder="Auto round"
                          value={draftMrp}
                          onChange={(e) => setDraftMrp(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#dfd3bf] bg-white px-3 py-2 text-base text-ink-900 outline-none focus:border-champagne-500 sm:text-sm"
                        />
                      </div>
                    </div>
                    {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-champagne-600 disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      {saving ? 'Saving to Backend...' : 'Save Changes'}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Quick tip */}
              <div className="mt-auto pt-6">
                <p className="text-[11px] leading-relaxed text-ink-400">
                  Tip: Use arrow keys (<kbd className="rounded bg-ivory-200 px-1 py-0.5 font-mono text-[10px] text-ink-600">←</kbd>{' '}
                  <kbd className="rounded bg-ivory-200 px-1 py-0.5 font-mono text-[10px] text-ink-600">→</kbd>) to browse pieces. Share code{' '}
                  <strong className="font-mono text-ink-700">{product.code}</strong> to categorize this creation anytime.
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
