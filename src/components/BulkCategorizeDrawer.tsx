'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Layers, Loader2, X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import type { Category, CategoryId, Product } from '@/lib/types';

interface BulkCategorizeDrawerProps {
  open: boolean;
  products: Product[];
  categories: Category[];
  initialCategory?: Exclude<CategoryId, 'all'>;
  onClose: () => void;
  onAssigned: (category: Exclude<CategoryId, 'all'>, updatedCodes: string[], persisted: boolean, message?: string) => void;
}

function parseCodes(input: string): string[] {
  const tokens = input
    .toUpperCase()
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const unique = new Set<string>();
  for (const t of tokens) {
    if (/^VLA-\d{1,4}$/.test(t)) {
      unique.add(`VLA-${t.replace('VLA-', '').padStart(3, '0')}`);
    } else if (/^\d{1,3}$/.test(t)) {
      unique.add(`VLA-${t.padStart(3, '0')}`);
    }
  }
  return Array.from(unique);
}

export function BulkCategorizeDrawer({
  open,
  products,
  categories,
  initialCategory = 'hair-clip',
  onClose,
  onAssigned,
}: BulkCategorizeDrawerProps) {
  const [selectedCategory, setSelectedCategory] = useState<Exclude<CategoryId, 'all'>>(
    initialCategory === 'uncategorized' ? 'hair-clip' : initialCategory
  );

  useEffect(() => {
    if (open) {
      setSelectedCategory(initialCategory === 'uncategorized' ? 'hair-clip' : initialCategory);
      setStatusError(null);
    }
  }, [open, initialCategory]);
  const [rawInput, setRawInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const parsedCodes = useMemo(() => parseCodes(rawInput), [rawInput]);
  const productMap = useMemo(
    () => new Map(products.map((p) => [p.code.toUpperCase(), p])),
    [products]
  );

  const matchedProducts = parsedCodes
    .map((code) => productMap.get(code))
    .filter((p): p is Product => Boolean(p));
  const unknownCodes = parsedCodes.filter((code) => !productMap.has(code));

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (matchedProducts.length === 0) {
      setStatusError('Enter at least one valid code like 001, 005 or VLA-012.');
      return;
    }

    setSubmitting(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedCategory,
          codes: matchedProducts.map((p) => p.code),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusError(data.error ?? 'Failed to assign categories.');
      } else {
        onAssigned(
          selectedCategory,
          data.updatedCodes as string[],
          Boolean(data.persisted),
          data.message
        );
        setRawInput('');
      }
    } catch {
      setStatusError('Network error while updating categories.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-[#1e1916]/40 backdrop-blur-sm"
          />
          <motion.aside
            key="drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-md flex-col border-l border-[#e9decb] bg-[#fffdf9] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-ivory-200 px-6 py-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-champagne-100 text-champagne-600">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold leading-none text-ink-900">
                    Quick Categorize
                  </h3>
                  <p className="mt-1 text-xs text-ink-400">
                    Assign multiple VLA codes in one step
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-ivory-300 text-ink-500 transition hover:bg-ivory-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAssign} className="flex flex-1 flex-col gap-5 overflow-y-auto p-6">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                  1. Select Category
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? 'border-champagne-500 bg-champagne-100 text-champagne-600 shadow-sm'
                            : 'border-[#e9decb] bg-white text-ink-600 hover:border-champagne-300'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                  2. Paste VLA Codes or Numbers
                </label>
                <textarea
                  rows={4}
                  value={rawInput}
                  onChange={(e) => {
                    setRawInput(e.target.value);
                    setStatusError(null);
                  }}
                  placeholder="Example: 001, 002, 005, VLA-014, 29"
                  className="mt-2 w-full resize-none rounded-2xl border border-[#dfd3bf] bg-ivory-100 p-3.5 font-mono text-base text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-champagne-500 focus:bg-white sm:text-sm"
                />
                <p className="mt-1.5 text-[11px] text-ink-400">
                  Separate with commas, spaces, or new lines. Short numbers like <code className="font-mono text-ink-600">007</code> auto-match <code className="font-mono text-ink-600">VLA-007</code>.
                </p>
              </div>

              {/* Live preview thumbnails */}
              {parsedCodes.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                      Preview ({matchedProducts.length} matched)
                    </span>
                    {unknownCodes.length > 0 && (
                      <span className="text-[11px] font-medium text-rose-500">
                        Not found: {unknownCodes.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {matchedProducts.map((p) => (
                      <div
                        key={p.code}
                        className="flex items-center gap-2 rounded-xl border border-[#e9decb] bg-white p-1.5 pr-2.5 shadow-sm"
                      >
                        <div className="relative h-8 w-8 overflow-hidden rounded-lg bg-[#faf4e9]">
                          <Image src={p.imageUrl} alt={p.code} fill sizes="32px" className="object-contain p-0.5" />
                        </div>
                        <span className="font-mono text-[11px] font-bold text-ink-800">
                          {p.code}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {statusError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
                  {statusError}
                </p>
              )}

              <div className="mt-auto pt-4">
                <button
                  type="submit"
                  disabled={submitting || matchedProducts.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-ink-900 to-[#3c312b] px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:from-champagne-600 hover:to-champagne-500 disabled:opacity-45"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {submitting
                    ? 'Assigning...'
                    : `Assign ${matchedProducts.length || ''} Item${matchedProducts.length === 1 ? '' : 's'}`}
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
