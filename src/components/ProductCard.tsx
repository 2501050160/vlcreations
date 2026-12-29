'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Expand, Heart, ShoppingBag, Sparkles, Tag } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import type { Category, Product } from '@/lib/types';

interface ProductCardProps {
  product: Product;
  index: number;
  showPrices: boolean;
  isFavorite: boolean;
  cartQty: number;
  categoryMeta?: Category;
  layoutMode: 'grid' | 'masonry';
  onOpen: (product: Product) => void;
  onCopyCode: (code: string) => void;
  onToggleFavorite: (code: string) => void;
  onAddToCart: (code: string) => void;
}

export function ProductCard({
  product,
  index,
  showPrices,
  isFavorite,
  cartQty,
  categoryMeta,
  layoutMode,
  onOpen,
  onCopyCode,
  onToggleFavorite,
  onAddToCart,
}: ProductCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopyCode(product.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleFavorite(product.code);
  };

  const isCategorized = product.category !== 'uncategorized';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 26, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
      transition={{
        duration: 0.45,
        delay: Math.min(index * 0.03, 0.36),
        ease: [0.22, 1, 0.36, 1],
        layout: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
      }}
      whileHover={{ y: -6 }}
      onClick={() => onOpen(product)}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[16px] border border-[#e9decb] bg-[#fffdf9] shadow-card transition-shadow duration-500 hover:border-champagne-300 hover:shadow-card-hover sm:rounded-[22px]"
    >
      {/* Image frame — shows full uncropped product photo on pure white */}
      <div
        className={`card-shimmer relative w-full overflow-hidden bg-white ${
          layoutMode === 'grid' ? 'aspect-[4/5]' : ''
        }`}
        style={
          layoutMode === 'masonry'
            ? { aspectRatio: `${product.aspectRatio}` }
            : undefined
        }
      >
        <Image
          src={product.imageUrl}
          alt={`VL Creations ${product.code}`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-contain p-1.5 transition-transform duration-700 ease-out group-hover:scale-[1.04] sm:p-2"
          priority={index < 4}
        />

        {/* Minimal badge clarity — no harsh shadow over white studio photos */}

        {/* Unique VLA Code badge — always visible, click to copy */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={handleCopy}
          title={`Copy ${product.code}`}
          className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full border border-ink-900/10 bg-[#fffdf9]/95 px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-ink-900 shadow-sm backdrop-blur-md transition-colors hover:border-champagne-400 hover:bg-champagne-100 sm:left-3 sm:top-3 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]"
        >
          {copied ? (
            <>
              <Check className="h-2.5 w-2.5 text-emerald-600 sm:h-3 sm:w-3" />
              <span className="text-emerald-700">COPIED</span>
            </>
          ) : (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-champagne-500" />
              <span>{product.code}</span>
              <Copy className="hidden h-2.5 w-2.5 text-ink-400 opacity-0 transition-opacity group-hover:opacity-100 sm:inline" />
            </>
          )}
        </motion.button>

        {/* Discount badge — animates smoothly out when prices are hidden */}
        <AnimatePresence mode="wait">
          {showPrices && product.discountPercent !== null && (
            <motion.div
              key="discount-badge"
              initial={{ opacity: 0, scale: 0.6, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-2 top-2 z-10 inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-[#a6564e] to-[#c97b73] px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-white shadow-md sm:right-3 sm:top-3 sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[10px]"
            >
              <Sparkles className="hidden h-2.5 w-2.5 sm:inline" />
              {product.discountPercent}% OFF
            </motion.div>
          )}
          {showPrices && product.pricePending && (
            <motion.div
              key="pending-badge"
              initial={{ opacity: 0, scale: 0.6, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-2 top-2 z-10 inline-flex items-center gap-0.5 rounded-full bg-champagne-500/95 px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-white shadow-md sm:right-3 sm:top-3 sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[10px]"
            >
              <Tag className="h-2.5 w-2.5" />
              Rate TBD
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom quick action hover bar (always reachable on mobile) */}
        <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 opacity-100 sm:bottom-3 sm:right-3 sm:gap-1.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.84 }}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(product.code);
            }}
            aria-label={`Add ${product.code} to cart`}
            title="Add to cart"
            className={`relative flex h-7 w-7 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-colors sm:h-8 sm:w-8 ${
              cartQty > 0
                ? 'border-emerald-300 bg-emerald-600 text-white'
                : 'border-ink-900/10 bg-[#fffdf9]/95 text-ink-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {cartQty > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink-900 px-1 font-mono text-[9px] font-bold text-white">
                {cartQty}
              </span>
            )}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.84 }}
            onClick={handleFavorite}
            aria-label={isFavorite ? 'Remove from shortlist' : 'Add to shortlist'}
            className={`flex h-7 w-7 items-center justify-center rounded-full border backdrop-blur-md transition-colors sm:h-8 sm:w-8 ${
              isFavorite
                ? 'border-rose-200 bg-rose-50 text-rose-500'
                : 'border-ink-900/10 bg-[#fffdf9]/92 text-ink-600 hover:text-rose-500'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-rose-500' : ''}`} />
          </motion.button>
          <span className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/70 bg-[#fffdf9]/90 text-ink-600 opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100 sm:flex">
            <Expand className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>

      {/* Card footer */}
      <div className="flex flex-col gap-1 px-2.5 py-2.5 sm:gap-1.5 sm:px-3.5 sm:py-3">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="min-w-0">
            <p className="truncate font-serif text-[15px] font-semibold leading-tight text-ink-900 sm:text-[17px]">
              {product.name}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-medium text-ink-400 sm:text-[11px]">
              {isCategorized && categoryMeta ? categoryMeta.label : 'Awaiting category'}
            </p>
          </div>
          {!showPrices && (
            <span className="shrink-0 rounded-full bg-ivory-200 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-ink-600 sm:px-2 sm:text-[10px]">
              #{product.shortNumber}
            </span>
          )}
        </div>

        {/* Animated price row — disappears cleanly when prices are hidden */}
        <AnimatePresence initial={false}>
          {showPrices && (
            <motion.div
              key="price-row"
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: 'auto', marginTop: 4 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-ivory-200/90 pt-1.5 sm:pt-2"
            >
              {product.price !== null && product.mrp !== null ? (
                <div className="flex flex-wrap items-baseline justify-between gap-x-1.5 gap-y-1 sm:gap-x-2">
                  <div className="flex items-baseline gap-1.5 sm:gap-2">
                    <span className="font-serif text-[19px] font-bold leading-none text-ink-900 sm:text-[23px]">
                      ₹{product.price}
                    </span>
                    <span className="text-[11px] font-medium text-ink-400 line-through decoration-rosewood-400/70 sm:text-[12px]">
                      ₹{product.mrp}
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70 sm:px-2 sm:text-[10px]">
                    Save ₹{product.discountAmount}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-champagne-600">
                    Price on request
                  </span>
                  <span className="text-[10px] text-ink-400">Tap to set</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}
