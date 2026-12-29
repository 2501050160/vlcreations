'use client';

import { motion } from 'framer-motion';
import { Check, Copy, ExternalLink } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import type { Category, Product } from '@/lib/types';

interface CodeSheetViewProps {
  products: Product[];
  categories: Category[];
  isAuthenticated: boolean;
  showPrices: boolean;
  onOpen: (product: Product) => void;
  onCopyCode: (code: string) => void;
}

export function CodeSheetView({
  products,
  categories,
  isAuthenticated,
  showPrices,
  onOpen,
  onCopyCode,
}: CodeSheetViewProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const catMap = new Map(categories.map((c) => [c.id, c.label]));

  const handleCopy = (code: string) => {
    onCopyCode(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1300);
  };

  const handleCopySheet = () => {
    const lines = products.map(
      (p) =>
        `${p.code} | #${p.shortNumber} | ${
          p.price !== null ? `₹${p.price} (MRP ₹${p.mrp}, ${p.discountPercent}% off)` : 'Price TBD'
        } | ${catMap.get(p.category) ?? 'Uncategorized'}`
    );
    navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.35 }}
      className="overflow-hidden rounded-[24px] border border-[#e9decb] bg-[#fffdf9]/95 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-200 bg-ivory-100/80 px-5 py-3.5">
        <div>
          <h3 className="font-serif text-xl font-bold text-ink-900">
            VLA Code Reference Sheet
          </h3>
          <p className="text-xs text-ink-500">
            Use these unique codes to send category lists in your next message (e.g. &ldquo;Pendant: 001, 006, 012&rdquo;)
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopySheet}
          className="inline-flex items-center gap-1.5 rounded-full border border-champagne-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-champagne-600 shadow-sm transition hover:bg-champagne-100"
        >
          {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedAll ? 'Copied All Codes!' : 'Copy Full List'}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-ivory-200 bg-ivory-50 text-[11px] font-semibold uppercase tracking-widest text-ink-400">
              <th className="px-5 py-3">Item</th>
              <th className="px-4 py-3">VLA Code</th>
              {showPrices && <th className="px-4 py-3">Offer Rate</th>}
              {showPrices && <th className="px-4 py-3">Original MRP</th>}
              {showPrices && <th className="px-4 py-3">Discount</th>}
              <th className="px-4 py-3">Category</th>
              <th className="px-5 py-3 text-right">View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-200/75">
            {products.map((p) => (
              <tr
                key={p.code}
                onClick={() => onOpen(p)}
                className="cursor-pointer transition-colors hover:bg-champagne-100/35"
              >
                <td className="px-5 py-2.5">
                  <div className="relative h-12 w-12 overflow-hidden rounded-xl border border-[#e9decb] bg-[#faf4e9]">
                    <Image
                      src={p.imageUrl}
                      alt={p.code}
                      fill
                      sizes="48px"
                      className="object-contain p-0.5"
                    />
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(p.code);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e6dac6] bg-white px-2.5 py-1 font-mono text-xs font-bold text-ink-900 transition hover:border-champagne-400 hover:bg-champagne-100"
                  >
                    {copiedCode === p.code ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3 text-ink-400" />
                    )}
                    {p.code}
                  </button>
                </td>
                {showPrices && (
                  <td className="px-4 py-2.5 font-serif text-lg font-bold text-ink-900">
                    {p.price !== null ? `₹${p.price}` : <span className="text-xs font-sans text-champagne-600">TBD</span>}
                  </td>
                )}
                {showPrices && (
                  <td className="px-4 py-2.5 text-xs font-medium text-ink-400 line-through">
                    {p.mrp !== null ? `₹${p.mrp}` : '—'}
                  </td>
                )}
                {showPrices && (
                  <td className="px-4 py-2.5">
                    {p.discountPercent !== null ? (
                      <span className="rounded-full bg-rosewood-100 px-2.5 py-0.5 text-[11px] font-bold text-rosewood-500">
                        {p.discountPercent}% OFF (-₹{p.discountAmount})
                      </span>
                    ) : (
                      <span className="text-xs text-ink-300">—</span>
                    )}
                  </td>
                )}
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      p.category === 'uncategorized'
                        ? 'bg-ivory-200 text-ink-500'
                        : 'bg-champagne-100 text-champagne-600'
                    }`}
                  >
                    {catMap.get(p.category) ?? 'Uncategorized'}
                  </span>
                </td>
                <td className="px-5 py-2.5 text-right">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ivory-200/80 text-ink-600 transition hover:bg-champagne-200 hover:text-ink-900">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}
