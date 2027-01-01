'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  Database,
  Delete,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Inbox,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Category, CategoryId, OrderRecord, OrderStatus, Product, StoreSettings } from '@/lib/types';

type AdminTab = 'orders' | 'products' | 'settings';
type OrderFilter = 'all' | OrderStatus;

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  initialSettings: StoreSettings;
  initialStorageMode: 'kv' | 'file' | 'memory';
  initialCategories: Category[];
  initialProducts: Product[];
  initialOrders: OrderRecord[];
}

interface OrderCounts {
  all: number;
  pending: number;
  confirmed: number;
  ignored: number;
  unread: number;
}

interface ToastItem {
  id: number;
  text: string;
  tone: 'emerald' | 'gold' | 'rose' | 'ink';
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore autoplay restriction
  }
}

function compressImageToDataUrl(file: File, maxDim = 1100): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const s = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * s);
          h = Math.round(h * s);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ dataUrl, width: w, height: h });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function formatTimeAgo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function computeOrderCounts(orders: OrderRecord[]): OrderCounts {
  return {
    all: orders.length,
    pending: orders.filter((o) => o.status === 'pending').length,
    confirmed: orders.filter((o) => o.status === 'confirmed').length,
    ignored: orders.filter((o) => o.status === 'ignored').length,
    unread: orders.filter((o) => !o.seenByAdmin).length,
  };
}

export function AdminDashboard({
  initialAuthenticated,
  initialSettings,
  initialStorageMode,
  initialCategories,
  initialProducts,
  initialOrders,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);

  // PIN Lock screen state
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  // Core Admin Data
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [storageMode, setStorageMode] = useState(initialStorageMode);
  const [categories] = useState<Category[]>(initialCategories);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [counts, setCounts] = useState<OrderCounts>(() => computeOrderCounts(initialOrders));

  // UI Navigation
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState<CategoryId>('all');

  const [togglingRates, setTogglingRates] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [desktopNotif, setDesktopNotif] = useState<NotificationPermission>('default');
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  // Product Add/Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<Exclude<CategoryId, 'all'>>('hair-clip');
  const [formPrice, setFormPrice] = useState('');
  const [formMrp, setFormMrp] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formImageDataUrl, setFormImageDataUrl] = useState<string | null>(null);
  const [formWidth, setFormWidth] = useState(1000);
  const [formHeight, setFormHeight] = useState(1000);
  const [formInStock, setFormInStock] = useState(true);
  const [formHidden, setFormHidden] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const knownOrderIdsRef = useRef<Set<string>>(new Set(initialOrders.map((o) => o.id)));

  const showToast = useCallback((text: string, tone: ToastItem['tone'] = 'ink') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => setToast((prev) => (prev?.id === id ? null : prev)), 3200);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setDesktopNotif(Notification.permission);
    }
  }, []);

  const loadAllAdminData = useCallback(async (isPoll = false) => {
    if (!isPoll) setRefreshing(true);
    try {
      const [settingsRes, productsRes, ordersRes] = await Promise.all([
        fetch('/api/admin/settings', { cache: 'no-store' }),
        fetch('/api/admin/products', { cache: 'no-store' }),
        fetch('/api/admin/orders', { cache: 'no-store' }),
      ]);

      if (settingsRes.status === 401 || productsRes.status === 401 || ordersRes.status === 401) {
        setAuthenticated(false);
        return;
      }

      if (settingsRes.ok) {
        const s = await settingsRes.json();
        setSettings(s.settings);
        setStorageMode(s.storageMode);
      }
      if (productsRes.ok) {
        const p = await productsRes.json();
        setProducts(p.products);
      }
      if (ordersRes.ok) {
        const o = await ordersRes.json();
        const incoming = o.orders as OrderRecord[];
        const newOnes = incoming.filter((ord) => !knownOrderIdsRef.current.has(ord.id));
        if (isPoll && newOnes.length > 0) {
          const latest = newOnes[0];
          showToast(
            `New WhatsApp order from ${latest.customerName} (${latest.totalItems} item${latest.totalItems === 1 ? '' : 's'})!`,
            'emerald'
          );
          if (soundEnabled) playSoftChime();
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('VL Creations — New WhatsApp Order', {
              body: `${latest.customerName} (${latest.customerPhone}) requested ${latest.totalItems} item(s).`,
            });
          }
        }
        knownOrderIdsRef.current = new Set(incoming.map((ord) => ord.id));
        setOrders(incoming);
        setCounts(o.counts);
      }
    } catch {
      if (!isPoll) showToast('Could not sync with server', 'rose');
    } finally {
      if (!isPoll) setRefreshing(false);
    }
  }, [showToast, soundEnabled]);

  // Poll for new WhatsApp order requests every 12 seconds while admin is open
  useEffect(() => {
    if (!authenticated) return;
    const timer = setInterval(() => {
      loadAllAdminData(true);
    }, 12000);
    return () => clearInterval(timer);
  }, [authenticated, loadAllAdminData]);

  // PIN login handler
  const submitPin = useCallback(
    async (candidate: string) => {
      if (candidate.length < 4 || pinLoading) return;
      setPinLoading(true);
      setPinError(null);
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: candidate }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPinError(data.error ?? 'Incorrect PIN.');
          setPin('');
          setShakeKey((k) => k + 1);
        } else {
          setPin('');
          setAuthenticated(true);
          await loadAllAdminData(false);
          showToast('Welcome to VL Creations Admin', 'gold');
        }
      } catch {
        setPinError('Network error. Please try again.');
      } finally {
        setPinLoading(false);
      }
    },
    [pinLoading, loadAllAdminData, showToast]
  );

  const appendDigit = useCallback(
    (d: string) => {
      if (pin.length >= 6 || pinLoading) return;
      const next = pin + d;
      setPin(next);
      setPinError(null);
      if (next.length === 6) {
        submitPin(next);
      }
    },
    [pin, pinLoading, submitPin]
  );

  useEffect(() => {
    if (authenticated) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) appendDigit(e.key);
      else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
      else if (e.key === 'Enter' && pin.length >= 4) submitPin(pin);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authenticated, appendDigit, pin, submitPin]);

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    setAuthenticated(false);
    setPin('');
    showToast('Admin logged out', 'ink');
  };

  // Global Toggle: Public Rates ON/OFF
  const handleTogglePublicRates = async () => {
    if (togglingRates) return;
    setTogglingRates(true);
    const nextVal = !settings.publicPricesEnabled;
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicPricesEnabled: nextVal }),
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(data.settings);
        setStorageMode(data.storageMode);
        showToast(
          nextVal
            ? 'Rates are now visible to EVERYONE without login!'
            : 'Rates locked — login is now required for customers.',
          nextVal ? 'emerald' : 'gold'
        );
      } else {
        showToast(data.error ?? 'Failed to update setting', 'rose');
      }
    } catch {
      showToast('Network error updating setting', 'rose');
    } finally {
      setTogglingRates(false);
    }
  };

  // Order Actions
  const handleMarkAllSeen = async () => {
    setActiveTab('orders');
    if (counts.unread === 0) return;
    await fetch('/api/admin/orders', { method: 'POST' }).catch(() => {});
    setOrders((prev) => prev.map((o) => ({ ...o, seenByAdmin: true })));
    setCounts((prev) => ({ ...prev, unread: 0 }));
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, seenByAdmin: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setOrders((prev) => {
          const next = prev.map((o) => (o.id === id ? data.order : o));
          setCounts(computeOrderCounts(next));
          return next;
        });
        showToast(
          status === 'ignored'
            ? `${id} moved to Ignored Orders`
            : status === 'confirmed'
              ? `${id} confirmed!`
              : `${id} restored to Pending`,
          status === 'confirmed' ? 'emerald' : status === 'ignored' ? 'gold' : 'ink'
        );
      }
    } catch {
      showToast('Could not update order', 'rose');
    }
  };

  const handleDeleteOrder = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setOrders((prev) => {
          const next = prev.filter((o) => o.id !== id);
          knownOrderIdsRef.current.delete(id);
          setCounts(computeOrderCounts(next));
          return next;
        });
        showToast(`Deleted order ${id}`, 'ink');
      }
    } catch {
      showToast('Could not delete order', 'rose');
    }
  };

  const requestDesktopNotifications = async () => {
    if (!('Notification' in window)) {
      showToast('Browser does not support desktop notifications', 'rose');
      return;
    }
    const perm = await Notification.requestPermission();
    setDesktopNotif(perm);
    if (perm === 'granted') showToast('Desktop order alerts enabled!', 'emerald');
  };

  // Product Editor helpers
  const suggestNextCode = () => {
    let max = 0;
    for (const p of products) {
      const m = p.code.match(/VLA-(\d+)/i);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `VLA-${String(max + 1).padStart(3, '0')}`;
  };

  const openAddProduct = () => {
    setEditingProduct(null);
    const nextCode = suggestNextCode();
    setFormCode(nextCode);
    setFormName(`Creation ${nextCode}`);
    setFormCategory('hair-clip');
    setFormPrice('');
    setFormMrp('');
    setFormImageUrl('');
    setFormImageDataUrl(null);
    setFormWidth(1000);
    setFormHeight(1000);
    setFormInStock(true);
    setFormHidden(false);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setFormCode(p.code);
    setFormName(p.name);
    setFormCategory(p.category);
    setFormPrice(p.price !== null ? String(p.price) : '');
    setFormMrp(p.mrp !== null ? String(p.mrp) : '');
    setFormImageUrl(p.imageUrl);
    setFormImageDataUrl(null);
    setFormWidth(p.width);
    setFormHeight(p.height);
    setFormInStock(p.inStock);
    setFormHidden(Boolean(p.hidden));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setFormError('Image must be smaller than 12 MB.');
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file, 1100);
      setFormImageDataUrl(compressed.dataUrl);
      setFormWidth(compressed.width);
      setFormHeight(compressed.height);
      setFormError(null);
    } catch {
      setFormError('Could not process that image file.');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSaving(true);
    setFormError(null);

    const priceVal = formPrice.trim() ? parseInt(formPrice.trim(), 10) : null;
    const mrpVal = formMrp.trim() ? parseInt(formMrp.trim(), 10) : null;
    if (priceVal !== null && (Number.isNaN(priceVal) || priceVal <= 0)) {
      setFormError('Enter a valid positive sale price.');
      setFormSaving(false);
      return;
    }
    if (mrpVal !== null && (Number.isNaN(mrpVal) || mrpVal <= 0)) {
      setFormError('Enter a valid positive MRP.');
      setFormSaving(false);
      return;
    }

    try {
      if (editingProduct) {
        const res = await fetch(`/api/admin/products/${encodeURIComponent(editingProduct.code)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formName.trim() || editingProduct.name,
            category: formCategory,
            price: priceVal,
            mrp: mrpVal,
            inStock: formInStock,
            hidden: formHidden,
            ...(formImageDataUrl
              ? { imageDataUrl: formImageDataUrl, width: formWidth, height: formHeight }
              : formImageUrl.trim() !== editingProduct.imageUrl
                ? { imageUrl: formImageUrl.trim() }
                : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error ?? 'Could not update product.');
        } else {
          setProducts((prev) => prev.map((p) => (p.code === data.product.code ? data.product : p)));
          setEditorOpen(false);
          showToast(`Updated ${data.product.code}`, 'emerald');
        }
      } else {
        if (!formImageDataUrl && !formImageUrl.trim()) {
          setFormError('Please upload a photo or paste an image URL.');
          setFormSaving(false);
          return;
        }
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: formCode.trim(),
            name: formName.trim() || undefined,
            category: formCategory,
            price: priceVal,
            mrp: mrpVal,
            inStock: formInStock,
            hidden: formHidden,
            imageDataUrl: formImageDataUrl ?? undefined,
            imageUrl: !formImageDataUrl ? formImageUrl.trim() : undefined,
            width: formWidth,
            height: formHeight,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error ?? 'Could not add product.');
        } else {
          setProducts((prev) =>
            [...prev, data.product].sort((a, b) => a.code.localeCompare(b.code))
          );
          setEditorOpen(false);
          showToast(`Added ${data.product.code} to the catalog!`, 'emerald');
        }
      }
    } catch {
      setFormError('Network error while saving product.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleToggleProductVisibility = async (p: Product) => {
    const nextHidden = !p.hidden;
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(p.code)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hidden: nextHidden }),
      });
      const data = await res.json();
      if (res.ok) {
        setProducts((prev) => prev.map((x) => (x.code === p.code ? data.product : x)));
        showToast(
          nextHidden ? `${p.code} hidden from users` : `${p.code} is now visible to users`,
          nextHidden ? 'gold' : 'emerald'
        );
      }
    } catch {
      showToast('Could not update visibility', 'rose');
    }
  };

  const handleDeleteProduct = async (code: string) => {
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(code)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.code !== code));
        setConfirmDeleteCode(null);
        showToast(`Removed ${code} from catalog`, 'ink');
      } else {
        showToast('Could not remove product', 'rose');
      }
    } catch {
      showToast('Network error removing product', 'rose');
    }
  };

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (productCatFilter !== 'all' && p.category !== productCatFilter) return false;
      const q = productSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.shortNumber.includes(q) ||
        (p.price !== null && String(p.price) === q)
      );
    });
  }, [products, productCatFilter, productSearch]);

  // ---------------------------------------------------
  // PIN LOCK SCREEN
  // ---------------------------------------------------
  if (!authenticated) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
        <motion.div
          key={shakeKey}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            x: pinError ? [0, -10, 10, -8, 8, -4, 4, 0] : 0,
          }}
          transition={{ duration: pinError ? 0.42 : 0.45 }}
          className="relative w-full max-w-sm overflow-hidden rounded-[30px] border border-[#e9decb] bg-[#fffdf9]/95 p-7 shadow-2xl backdrop-blur-xl sm:p-8"
        >
          <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full border border-dashed border-champagne-300/60" />

          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-champagne-100 to-rosewood-100 text-champagne-600 shadow-sm">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-serif text-3xl font-bold text-ink-900">
              Admin Access
            </h1>
            <p className="mt-1 text-xs text-ink-500">
              Enter your 6-digit PIN to open the VL Creations control panel
            </p>
          </div>

          {/* 6 PIN dots */}
          <div className="mt-7 flex items-center justify-center gap-3">
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const filled = i < pin.length;
              return (
                <motion.span
                  key={i}
                  animate={{ scale: filled ? 1.18 : 1 }}
                  className={`h-4 w-4 rounded-full border-2 transition-colors ${
                    filled
                      ? 'border-champagne-500 bg-champagne-500 shadow-sm'
                      : 'border-[#d7c6ab] bg-ivory-100'
                  }`}
                />
              );
            })}
          </div>

          {pinError && (
            <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-600">
              {pinError}
            </p>
          )}

          {/* Numeric Keypad */}
          <div className="mt-7 grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <motion.button
                key={d}
                type="button"
                whileTap={{ scale: 0.9 }}
                disabled={pinLoading}
                onClick={() => appendDigit(d)}
                className="flex h-14 items-center justify-center rounded-2xl border border-[#ece1cf] bg-white font-mono text-xl font-bold text-ink-900 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100/60"
              >
                {d}
              </motion.button>
            ))}
            <button
              type="button"
              disabled={pinLoading}
              onClick={() => {
                setPin('');
                setPinError(null);
              }}
              className="flex h-14 items-center justify-center rounded-2xl border border-[#ece1cf] bg-ivory-100 text-xs font-semibold text-ink-500 transition hover:bg-ivory-200"
            >
              Clear
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              disabled={pinLoading}
              onClick={() => appendDigit('0')}
              className="flex h-14 items-center justify-center rounded-2xl border border-[#ece1cf] bg-white font-mono text-xl font-bold text-ink-900 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100/60"
            >
              0
            </motion.button>
            <button
              type="button"
              disabled={pinLoading}
              onClick={() => setPin((p) => p.slice(0, -1))}
              aria-label="Backspace"
              className="flex h-14 items-center justify-center rounded-2xl border border-[#ece1cf] bg-ivory-100 text-ink-600 transition hover:bg-ivory-200"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          {pinLoading && (
            <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-champagne-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Verifying PIN...
            </div>
          )}

          <div className="mt-6 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-ink-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to VL Creations Store
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  // ---------------------------------------------------
  // AUTHENTICATED ADMIN DASHBOARD
  // ---------------------------------------------------
  return (
    <div className="min-h-screen pb-20">
      {/* Top Sticky Admin Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e9decb] glass-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2e2622] to-[#56453c] text-champagne-300 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold leading-none text-ink-900 sm:text-2xl">
                VL Creations <span className="gold-gradient-text">Admin</span>
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-ink-400">
                Store rates, products &amp; WhatsApp orders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Notification Bell */}
            <button
              type="button"
              onClick={handleMarkAllSeen}
              title="Order notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#e3d4bc] bg-white text-ink-700 shadow-sm transition hover:border-champagne-400"
            >
              <Bell className={`h-4 w-4 ${counts.unread > 0 ? 'text-emerald-600' : ''}`} />
              {counts.unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 animate-pulse items-center justify-center rounded-full bg-emerald-600 px-1 font-mono text-[10px] font-bold text-white shadow">
                  {counts.unread}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => loadAllAdminData(false)}
              title="Refresh data"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e3d4bc] bg-white text-ink-600 shadow-sm transition hover:border-champagne-400"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3d4bc] bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 shadow-sm transition hover:border-champagne-400 hover:bg-champagne-100/60"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">View Store</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Global Public Rates Toggle Banner */}
        <section className="overflow-hidden rounded-[26px] border border-[#e9decb] bg-[#fffdf9]/90 p-5 shadow-glass sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm transition-colors ${
                  settings.publicPricesEnabled
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-champagne-100 text-champagne-600'
                }`}
              >
                {settings.publicPricesEnabled ? (
                  <Eye className="h-6 w-6" />
                ) : (
                  <Lock className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-2xl font-bold leading-tight text-ink-900">
                    Public Rates Visibility
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      settings.publicPricesEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {settings.publicPricesEnabled ? 'ON — Public' : 'OFF — Login Required'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-500 sm:text-sm">
                  {settings.publicPricesEnabled
                    ? 'All visitors can see product rates, MRPs, and discounts right now without logging in.'
                    : 'Only logged-in customers (or admin) can see product rates. Turn ON to reveal rates to everyone.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.publicPricesEnabled}
              disabled={togglingRates}
              onClick={handleTogglePublicRates}
              className={`relative inline-flex h-11 w-[168px] shrink-0 items-center rounded-full px-1.5 font-semibold shadow-inner transition-colors ${
                settings.publicPricesEnabled
                  ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white'
                  : 'bg-[#d8cbb6] text-ink-800'
              }`}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md ${
                  settings.publicPricesEnabled ? 'ml-auto text-emerald-600' : 'mr-auto text-ink-600'
                }`}
              >
                {togglingRates ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : settings.publicPricesEnabled ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
              </motion.span>
              <span
                className={`pointer-events-none absolute text-xs font-bold uppercase tracking-wider ${
                  settings.publicPricesEnabled ? 'left-4 text-white' : 'right-4 text-ink-700'
                }`}
              >
                {settings.publicPricesEnabled ? 'Visible' : 'Hidden'}
              </span>
            </button>
          </div>

          {storageMode === 'memory' && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] font-medium text-amber-800">
              <Database className="h-3.5 w-3.5 shrink-0" />
              Running in serverless temporary storage. Connect <strong>Vercel KV / Upstash Redis</strong> in Vercel env vars for permanent multi-device cloud sync.
            </div>
          )}
        </section>

        {/* KPI Row */}
        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className="rounded-2xl border border-[#ece1cf] bg-white p-4 text-left shadow-sm transition hover:border-champagne-400"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
              Active Products
            </p>
            <p className="mt-1 font-serif text-3xl font-bold leading-none text-ink-900">
              {products.filter((p) => !p.hidden).length}
            </p>
            <p className="mt-1 text-[11px] text-ink-400">
              {products.filter((p) => p.hidden).length} hidden
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('orders');
              setOrderFilter('pending');
            }}
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-left shadow-sm transition hover:border-emerald-400"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-700">
              Pending Orders
            </p>
            <p className="mt-1 font-serif text-3xl font-bold leading-none text-emerald-800">
              {counts.pending}
            </p>
            <p className="mt-1 text-[11px] font-medium text-emerald-700">
              {counts.unread} unread alert{counts.unread === 1 ? '' : 's'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('orders');
              setOrderFilter('ignored');
            }}
            className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-left shadow-sm transition hover:border-amber-400"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-700">
              Ignored Orders
            </p>
            <p className="mt-1 font-serif text-3xl font-bold leading-none text-amber-800">
              {counts.ignored}
            </p>
            <p className="mt-1 text-[11px] font-medium text-amber-700">
              Hidden from users
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('orders');
              setOrderFilter('confirmed');
            }}
            className="rounded-2xl border border-[#ece1cf] bg-white p-4 text-left shadow-sm transition hover:border-champagne-400"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">
              Confirmed Orders
            </p>
            <p className="mt-1 font-serif text-3xl font-bold leading-none text-ink-900">
              {counts.confirmed}
            </p>
            <p className="mt-1 text-[11px] text-ink-400">
              {counts.all} total logged
            </p>
          </button>
        </section>

        {/* Main Admin Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-full border border-[#e6dac6] bg-white/90 p-1.5 shadow-sm w-fit">
          {(
            [
              { id: 'orders', label: 'Orders & Alerts', icon: Inbox, badge: counts.pending },
              { id: 'products', label: 'Products', icon: Package, badge: products.length },
              { id: 'settings', label: 'Settings', icon: Settings, badge: 0 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active ? 'text-white' : 'text-ink-600 hover:text-ink-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adminTabPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#2e2622] to-[#514138] shadow-sm"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                      active ? 'bg-white/20 text-champagne-100' : 'bg-ivory-200 text-ink-600'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="mt-6">
          <AnimatePresence mode="wait">
            {/* ---------------- ORDERS TAB ---------------- */}
            {activeTab === 'orders' && (
              <motion.section
                key="tab-orders"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', label: 'All Orders', count: counts.all },
                        { id: 'pending', label: 'Pending', count: counts.pending },
                        { id: 'ignored', label: 'Ignored', count: counts.ignored },
                        { id: 'confirmed', label: 'Confirmed', count: counts.confirmed },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderFilter(f.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          orderFilter === f.id
                            ? f.id === 'ignored'
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : f.id === 'pending'
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-ink-900 bg-ink-900 text-white'
                            : 'border-[#e3d4bc] bg-white text-ink-600 hover:border-champagne-400'
                        }`}
                      >
                        {f.label}
                        <span className="font-mono text-[10px] opacity-80">({f.count})</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSoundEnabled((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#e3d4bc] bg-white px-3 py-1.5 text-xs font-semibold text-ink-600 hover:border-champagne-400"
                    >
                      {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-600" /> : <VolumeX className="h-3.5 w-3.5 text-ink-400" />}
                      {soundEnabled ? 'Sound On' : 'Muted'}
                    </button>
                    {desktopNotif !== 'granted' && (
                      <button
                        type="button"
                        onClick={requestDesktopNotifications}
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        Enable Alerts
                      </button>
                    )}
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-[#dccbb0] bg-white/80 px-6 py-16 text-center">
                    <Inbox className="mx-auto h-10 w-10 text-champagne-400" />
                    <h3 className="mt-4 font-serif text-2xl font-bold text-ink-900">
                      No {orderFilter === 'all' ? '' : orderFilter} orders yet
                    </h3>
                    <p className="mt-1 text-xs text-ink-500">
                      Whenever a customer submits a WhatsApp order request from the storefront cart, it will appear here immediately.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {filteredOrders.map((order) => {
                      const cleanPhone = order.customerPhone.replace(/\D/g, '');
                      const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                      const replyMsg = encodeURIComponent(
                        `Hello ${order.customerName}! Regarding your VL Creations order ${order.id} (${order.totalItems} item${order.totalItems === 1 ? '' : 's'}) — `
                      );
                      return (
                        <motion.article
                          layout
                          key={order.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`rounded-[22px] border bg-white p-5 shadow-card ${
                            !order.seenByAdmin
                              ? 'border-emerald-300 ring-2 ring-emerald-100'
                              : order.status === 'ignored'
                                ? 'border-amber-200 bg-amber-50/20'
                                : 'border-[#e9decb]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-ink-900">
                                  {order.id}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                    order.status === 'pending'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : order.status === 'ignored'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-sky-100 text-sky-800'
                                  }`}
                                >
                                  {order.status}
                                </span>
                                {!order.seenByAdmin && (
                                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold uppercase text-white">
                                    New
                                  </span>
                                )}
                              </div>
                              <p className="mt-1.5 font-serif text-xl font-bold text-ink-900">
                                {order.customerName}
                              </p>
                              <a
                                href={`tel:${order.customerPhone}`}
                                className="font-mono text-xs font-semibold text-champagne-600 hover:underline"
                              >
                                {order.customerPhone}
                              </a>
                            </div>
                            <div className="text-right">
                              <p className="text-[11px] font-medium text-ink-400">
                                {formatTimeAgo(order.createdAt)}
                              </p>
                              <p className="mt-1 font-serif text-2xl font-bold leading-none text-ink-900">
                                {order.subtotal > 0 ? `₹${order.subtotal}` : `${order.totalItems} items`}
                              </p>
                              <p className="mt-0.5 text-[10px] text-ink-400">
                                via {order.source === 'whatsapp' ? 'WhatsApp' : 'Copied Quote'}
                              </p>
                            </div>
                          </div>

                          {order.customerNote && (
                            <p className="mt-2.5 rounded-xl bg-ivory-100 px-3 py-2 text-xs text-ink-600">
                              <strong>Note:</strong> {order.customerNote}
                            </p>
                          )}

                          <div className="mt-3 space-y-1.5 border-t border-ivory-200 pt-3">
                            {order.items.map((item) => (
                              <div
                                key={`${order.id}-${item.code}`}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="text-ink-700">
                                  <strong className="font-mono text-ink-900">{item.code}</strong>{' '}
                                  <span className="text-ink-400">({item.category})</span> ×{' '}
                                  <strong>{item.quantity}</strong>
                                </span>
                                {item.lineTotal !== null && (
                                  <span className="font-mono font-semibold text-ink-800">
                                    ₹{item.lineTotal}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Order Action Controls */}
                          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ivory-200 pt-3.5">
                            {order.status !== 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => handleOrderStatus(order.id, 'confirmed')}
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirm
                              </button>
                            )}
                            {order.status !== 'ignored' ? (
                              <button
                                type="button"
                                onClick={() => handleOrderStatus(order.id, 'ignored')}
                                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Ignore
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOrderStatus(order.id, 'pending')}
                                className="inline-flex items-center gap-1 rounded-full border border-champagne-300 bg-champagne-100 px-3 py-1.5 text-[11px] font-semibold text-champagne-600 transition hover:bg-champagne-200"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Restore
                              </button>
                            )}
                            <a
                              href={`https://wa.me/${waPhone}?text=${replyMsg}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Reply
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(order.id)}
                              title="Delete order"
                              className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                )}
              </motion.section>
            )}

            {/* ---------------- PRODUCTS TAB ---------------- */}
            {activeTab === 'products' && (
              <motion.section
                key="tab-products"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-[200px] flex-1 max-w-sm">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search code, name, or price..."
                        className="w-full rounded-full border border-[#e3d4bc] bg-white py-2 pl-10 pr-4 text-sm outline-none focus:border-champagne-500"
                      />
                    </div>
                    <select
                      value={productCatFilter}
                      onChange={(e) => setProductCatFilter(e.target.value as CategoryId)}
                      className="rounded-full border border-[#e3d4bc] bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 outline-none focus:border-champagne-500"
                    >
                      <option value="all">All Categories</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={openAddProduct}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#2e2622] to-[#4e3d34] px-5 py-2.5 text-xs font-bold text-white shadow-gold transition hover:from-champagne-600 hover:to-champagne-500 sm:text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Add Product
                  </motion.button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((p) => (
                    <div
                      key={p.code}
                      className={`flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm transition ${
                        p.hidden ? 'border-amber-200 bg-amber-50/30 opacity-80' : 'border-[#e9decb]'
                      }`}
                    >
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-ivory-200 bg-white">
                        {p.imageUrl.startsWith('data:') ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imageUrl} alt={p.code} className="h-full w-full object-contain p-1" />
                        ) : (
                          <Image src={p.imageUrl} alt={p.code} fill sizes="80px" className="object-contain p-1" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-ink-900">{p.code}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                              p.hidden
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {p.hidden ? 'Hidden' : 'Live'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-medium text-ink-500">
                          {catMap.get(p.category) ?? p.category}
                        </p>
                        <div className="mt-1 flex items-baseline gap-1.5">
                          <span className="font-serif text-lg font-bold text-ink-900">
                            {p.price !== null ? `₹${p.price}` : 'Rate TBD'}
                          </span>
                          {p.mrp !== null && (
                            <span className="text-[11px] text-ink-400 line-through">₹{p.mrp}</span>
                          )}
                          {p.discountPercent !== null && (
                            <span className="text-[10px] font-bold text-rosewood-500">
                              {p.discountPercent}% off
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#e3d4bc] bg-ivory-50 px-2.5 py-1 text-[11px] font-semibold text-ink-700 hover:border-champagne-400"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProductVisibility(p)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#e3d4bc] bg-ivory-50 px-2.5 py-1 text-[11px] font-semibold text-ink-700 hover:border-amber-300"
                          >
                            {p.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            {p.hidden ? 'Show' : 'Hide'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCode(p.code)}
                            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.section>
            )}

            {/* ---------------- SETTINGS TAB ---------------- */}
            {activeTab === 'settings' && (
              <motion.section
                key="tab-settings"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <div className="rounded-[24px] border border-[#e9decb] bg-white p-6 shadow-sm">
                  <h3 className="font-serif text-2xl font-bold text-ink-900">
                    Notification Preferences
                  </h3>
                  <p className="mt-1 text-xs text-ink-500">
                    Control alerts when customers submit WhatsApp order requests.
                  </p>
                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between rounded-2xl border border-ivory-200 bg-ivory-50 p-3.5">
                      <div>
                        <p className="text-xs font-bold text-ink-900">Order Chime Sound</p>
                        <p className="text-[11px] text-ink-500">Play a gentle chime on new orders</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSoundEnabled((v) => !v);
                          if (!soundEnabled) playSoftChime();
                        }}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                          soundEnabled ? 'bg-emerald-600 text-white' : 'bg-ivory-200 text-ink-600'
                        }`}
                      >
                        {soundEnabled ? 'On' : 'Off'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-ivory-200 bg-ivory-50 p-3.5">
                      <div>
                        <p className="text-xs font-bold text-ink-900">Browser Desktop Alerts</p>
                        <p className="text-[11px] text-ink-500">Status: {desktopNotif}</p>
                      </div>
                      <button
                        type="button"
                        onClick={requestDesktopNotifications}
                        className="inline-flex items-center gap-1 rounded-full border border-[#e3d4bc] bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-700 hover:bg-champagne-100"
                      >
                        {desktopNotif === 'granted' ? <Bell className="h-3.5 w-3.5 text-emerald-600" /> : <BellOff className="h-3.5 w-3.5" />}
                        {desktopNotif === 'granted' ? 'Enabled' : 'Enable'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-[24px] border border-[#e9decb] bg-white p-6 shadow-sm">
                  <h3 className="font-serif text-2xl font-bold text-ink-900">
                    Store Information
                  </h3>
                  <div className="mt-4 space-y-2.5 text-xs text-ink-600">
                    <p className="flex justify-between border-b border-ivory-200 pb-2">
                      <span>Store Location</span>
                      <strong className="text-right text-ink-900">Lankelapalem Junction, Visakhapatnam</strong>
                    </p>
                    <p className="flex justify-between border-b border-ivory-200 pb-2">
                      <span>WhatsApp Orders Number</span>
                      <strong className="font-mono text-emerald-700">+91 98498 99577</strong>
                    </p>
                    <p className="flex justify-between border-b border-ivory-200 pb-2">
                      <span>Customer Demo Login</span>
                      <strong className="font-mono text-ink-900">123 / 123</strong>
                    </p>
                    <p className="flex justify-between pb-1">
                      <span>Storage Backend</span>
                      <strong className="uppercase text-champagne-600">{storageMode}</strong>
                    </p>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Add / Edit Product Modal */}
      <AnimatePresence>
        {editorOpen && (
          <motion.div
            key="editor-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditorOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#1e1916]/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.form
              onSubmit={handleSaveProduct}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.96 }}
              className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[#e9decb] bg-[#fffdf9] p-6 shadow-2xl sm:rounded-[28px]"
            >
              <div className="flex items-center justify-between border-b border-ivory-200 pb-3">
                <h3 className="font-serif text-2xl font-bold text-ink-900">
                  {editingProduct ? `Edit ${editingProduct.code}` : 'Add New Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-ivory-300 text-ink-500 hover:bg-ivory-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5">
                {/* Photo preview & upload */}
                <div className="flex items-center gap-4">
                  <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#e3d4bc] bg-white">
                    {formImageDataUrl || formImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={formImageDataUrl || formImageUrl}
                        alt="Preview"
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <ImagePlus className="h-7 w-7 text-ink-300" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-champagne-400 bg-champagne-100 px-3.5 py-1.5 text-xs font-semibold text-champagne-600 hover:bg-champagne-200"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload Photo
                    </button>
                    <input
                      type="text"
                      value={formImageDataUrl ? '' : formImageUrl}
                      onChange={(e) => {
                        setFormImageDataUrl(null);
                        setFormImageUrl(e.target.value);
                      }}
                      placeholder="...or paste image URL"
                      className="w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-1.5 text-xs outline-none focus:border-champagne-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      VLA Code
                    </label>
                    <input
                      type="text"
                      disabled={Boolean(editingProduct)}
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 font-mono text-base font-bold text-ink-900 outline-none focus:border-champagne-500 disabled:opacity-60 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      Category
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as Exclude<CategoryId, 'all'>)}
                      className="mt-1 w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base outline-none focus:border-champagne-500 sm:text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                    Product Name
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base outline-none focus:border-champagne-500 focus:bg-white sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      Offer Price (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder="e.g. 99"
                      className="mt-1 w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base outline-none focus:border-champagne-500 focus:bg-white sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      Original MRP (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formMrp}
                      onChange={(e) => setFormMrp(e.target.value)}
                      placeholder="Auto round"
                      className="mt-1 w-full rounded-xl border border-[#e3d4bc] bg-ivory-100 px-3 py-2 text-base outline-none focus:border-champagne-500 focus:bg-white sm:text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-ink-700">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formInStock}
                      onChange={(e) => setFormInStock(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                    In Stock
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!formHidden}
                      onChange={(e) => setFormHidden(!e.target.checked)}
                      className="h-4 w-4 rounded accent-champagne-600"
                    />
                    Visible to Users
                  </label>
                </div>

                {formError && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={formSaving}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2e2622] to-[#4e3d34] px-5 py-3 text-sm font-bold text-white shadow-gold transition hover:from-champagne-600 hover:to-champagne-500 disabled:opacity-55"
                >
                  {formSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingProduct ? 'Save Product Changes' : 'Add Product to Store'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirm Delete Modal */}
      <AnimatePresence>
        {confirmDeleteCode && (
          <motion.div
            key="delete-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmDeleteCode(null)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1e1916]/50 p-4 backdrop-blur-sm"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="w-full max-w-xs rounded-3xl border border-[#e9decb] bg-[#fffdf9] p-6 text-center shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <Trash2 className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-serif text-2xl font-bold text-ink-900">
                Remove {confirmDeleteCode}?
              </h3>
              <p className="mt-1 text-xs text-ink-500">
                This removes the product from the store for all users.
              </p>
              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteCode(null)}
                  className="flex-1 rounded-full border border-[#e3d4bc] bg-white py-2 text-xs font-semibold text-ink-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteProduct(confirmDeleteCode)}
                  className="flex-1 rounded-full bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            className="fixed bottom-5 left-1/2 z-[80] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-ink-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl"
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                toast.tone === 'emerald'
                  ? 'text-emerald-400'
                  : toast.tone === 'gold'
                    ? 'text-champagne-300'
                    : toast.tone === 'rose'
                      ? 'text-rose-400'
                      : 'text-white/70'
              }`}
            />
            <span>{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
