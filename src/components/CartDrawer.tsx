'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import type { Category, Product } from '@/lib/types';

export interface CartItem {
  code: string;
  quantity: number;
}

const WHATSAPP_NUMBER = '919849899577'; // +91 98498 99577
const DISPLAY_NUMBER = '+91 98498 99577';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  categories: Category[];
  isAuthenticated: boolean;
  publicPricesEnabled: boolean;
  showPrices: boolean;
  onClose: () => void;
  onUpdateQty: (code: string, delta: number) => void;
  onRemoveItem: (code: string) => void;
  onClearCart: () => void;
  onSent: (message: string) => void;
}

export function CartDrawer({
  open,
  items,
  products,
  categories,
  isAuthenticated,
  publicPricesEnabled,
  showPrices,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSent,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.code, p])), [products]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const enriched = useMemo(
    () =>
      items
        .map((item) => {
          const product = productMap.get(item.code);
          return product ? { ...item, product } : null;
        })
        .filter((x): x is { code: string; quantity: number; product: Product } => Boolean(x)),
    [items, productMap]
  );

  const totalCount = useMemo(
    () => enriched.reduce((sum, i) => sum + i.quantity, 0),
    [enriched]
  );

  const canViewPrices = isAuthenticated || publicPricesEnabled;
  const includePricesInQuote = canViewPrices && showPrices;

  const { subtotal, totalMrp, totalSavings } = useMemo(() => {
    if (!canViewPrices) return { subtotal: 0, totalMrp: 0, totalSavings: 0 };
    let sub = 0;
    let mrpSum = 0;
    for (const i of enriched) {
      if (i.product.price !== null) {
        sub += i.product.price * i.quantity;
        mrpSum += (i.product.mrp ?? i.product.price) * i.quantity;
      }
    }
    return { subtotal: sub, totalMrp: mrpSum, totalSavings: Math.max(0, mrpSum - sub) };
  }, [enriched, canViewPrices]);

  const buildWhatsAppMessage = () => {
    const lines: string[] = [
      'Hello VL Creations! 🛍️',
      'I would like a quotation and to proceed with the following order:',
      '',
      '*Customer Details:*',
      `• Name: ${customerName.trim() || '(Name)'}`,
      `• Phone: ${customerPhone.trim() || '(Phone)'}`,
    ];
    if (customerNote.trim()) {
      lines.push(`• Address / Note: ${customerNote.trim()}`);
    }
    lines.push('', '*Ordered Items:*');

    enriched.forEach((entry, idx) => {
      const cat = catMap.get(entry.product.category) ?? 'Item';
      if (includePricesInQuote && entry.product.price !== null) {
        const lineTotal = entry.product.price * entry.quantity;
        lines.push(
          `${idx + 1}. ${entry.code} (${cat}) — Qty: ${entry.quantity} — ₹${lineTotal} (₹${entry.product.price} each)`
        );
      } else {
        lines.push(`${idx + 1}. ${entry.code} (${cat}) — Qty: ${entry.quantity}`);
      }
    });

    lines.push('', `*Total Items:* ${totalCount}`);
    if (includePricesInQuote && subtotal > 0) {
      lines.push(`*Total Amount:* ₹${subtotal}`);
      if (totalSavings > 0) {
        lines.push(`*Total Savings:* ₹${totalSavings} (MRP ₹${totalMrp})`);
      }
    } else {
      lines.push('*Quotation:* Please share the price & total amount.');
    }
    lines.push(
      '',
      'Please share the final quotation, payment details, and dispatch timeline. Thank you!'
    );

    return lines.join('\n');
  };

  const validateForm = (): boolean => {
    if (enriched.length === 0) {
      setError('Your cart is empty. Add products first.');
      return false;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your name.');
      return false;
    }
    const digits = customerPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return false;
    }
    setError(null);
    return true;
  };

  const logOrderRequest = (source: 'whatsapp' | 'copy') => {
    fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerNote: customerNote.trim(),
        source,
        items: enriched.map((e) => ({ code: e.code, quantity: e.quantity })),
      }),
    }).catch(() => {
      // non-blocking so WhatsApp always opens cleanly
    });
  };

  const handleSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    logOrderRequest('whatsapp');
    const msg = buildWhatsAppMessage();
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    onSent('Opening WhatsApp with your order quotation!');
  };

  const handleCopyMessage = () => {
    if (!validateForm()) return;
    logOrderRequest('copy');
    const msg = buildWhatsAppMessage();
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    onSent('Quotation message copied to clipboard');
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="cart-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[65] bg-[#1e1916]/45 backdrop-blur-sm"
          />
          <motion.aside
            key="cart-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[70] flex w-full max-w-md flex-col border-l border-[#e9decb] bg-[#fffdf9] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-ivory-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-champagne-100 text-emerald-700 shadow-sm">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold leading-none text-ink-900">
                    Order Cart
                  </h3>
                  <p className="mt-1 text-xs text-ink-500">
                    {totalCount} item{totalCount === 1 ? '' : 's'} • WhatsApp {DISPLAY_NUMBER}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {enriched.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    title="Clear cart"
                    className="rounded-full border border-ivory-300 px-2.5 py-1 text-[11px] font-semibold text-ink-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close cart"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-ivory-300 text-ink-500 transition hover:bg-ivory-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {enriched.length === 0 ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ivory-200 text-ink-400">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <p className="mt-4 font-serif text-2xl font-bold text-ink-900">
                    Your cart is empty
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-ink-500">
                    Tap the bag icon on any VL Creations piece to add it and request a WhatsApp quotation.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {enriched.map(({ code, quantity, product }) => (
                    <motion.div
                      layout
                      key={code}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 40 }}
                      className="flex items-center gap-3 rounded-2xl border border-[#ece1cf] bg-white p-2.5 shadow-sm"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-ivory-200 bg-white">
                        <Image
                          src={product.imageUrl}
                          alt={code}
                          fill
                          sizes="64px"
                          className="object-contain p-1"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-ink-900">
                            {code}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(code)}
                            aria-label={`Remove ${code}`}
                            className="rounded-full p-1 text-ink-400 transition hover:bg-rose-50 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="truncate text-[11px] text-ink-400">
                          {catMap.get(product.category) ?? 'Creation'}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          {/* Qty stepper */}
                          <div className="inline-flex items-center rounded-full border border-[#e6dac6] bg-ivory-100 p-0.5">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(code, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-6 w-6 items-center justify-center rounded-full text-ink-700 transition hover:bg-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-bold text-ink-900">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(code, 1)}
                              aria-label="Increase quantity"
                              className="flex h-6 w-6 items-center justify-center rounded-full text-ink-700 transition hover:bg-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          {includePricesInQuote && product.price !== null && (
                            <div className="text-right">
                              <span className="font-serif text-lg font-bold leading-none text-ink-900">
                                ₹{product.price * quantity}
                              </span>
                              {quantity > 1 && (
                                <p className="text-[10px] text-ink-400">
                                  ₹{product.price} each
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  {/* Summary card */}
                  <div className="rounded-2xl border border-[#ebd8b7] bg-gradient-to-br from-[#fdf8ee] to-[#f8ede5] p-3.5">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-600">
                      <span>Total Items</span>
                      <span className="font-mono font-bold text-ink-900">{totalCount}</span>
                    </div>
                    {includePricesInQuote && subtotal > 0 ? (
                      <>
                        {totalSavings > 0 && (
                          <div className="mt-1.5 flex items-center justify-between text-xs font-medium text-emerald-700">
                            <span>Discount Savings</span>
                            <span className="font-mono font-bold">-₹{totalSavings}</span>
                          </div>
                        )}
                        <div className="mt-2 flex items-baseline justify-between border-t border-[#e7d4b3] pt-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-ink-800">
                            Total Amount
                          </span>
                          <span className="font-serif text-2xl font-bold leading-none text-ink-900">
                            ₹{subtotal}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="mt-2 border-t border-[#e7d4b3] pt-2 text-[11px] leading-snug text-ink-600">
                        Exact quotation &amp; total amount will be sent back on WhatsApp after you submit your order request.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Form — Customer Details + Send WhatsApp Quotation */}
            {enriched.length > 0 && (
              <form
                onSubmit={handleSendWhatsApp}
                className="space-y-2.5 border-t border-ivory-200 bg-[#fffdf9] px-5 pb-6 pt-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                  Your Details for Quotation
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setError(null);
                    }}
                    placeholder="Full Name *"
                    autoComplete="name"
                    className="w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base text-ink-900 placeholder:text-ink-400 outline-none focus:border-emerald-500 focus:bg-white sm:text-sm"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      setError(null);
                    }}
                    placeholder="Phone Number *"
                    autoComplete="tel"
                    className="w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base text-ink-900 placeholder:text-ink-400 outline-none focus:border-emerald-500 focus:bg-white sm:text-sm"
                  />
                </div>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="City / Address / Note (optional)"
                  className="w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base text-ink-900 placeholder:text-ink-400 outline-none focus:border-emerald-500 focus:bg-white sm:text-sm"
                />

                {error && (
                  <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600">
                    {error}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#1a7f42] to-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-105"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Send Order on WhatsApp
                  </motion.button>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    title="Copy quotation text"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#e3d4bc] bg-white text-ink-700 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </form>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
