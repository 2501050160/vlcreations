import { promises as fs } from 'fs';
import path from 'path';
import bundledProducts from '@/data/products.json';
import bundledSettings from '@/data/settings.json';
import bundledOrders from '@/data/orders.json';
import type { OrderRecord, Product, StoreSettings } from './types';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

const TMP_DIR = '/tmp/vl-creations-data';
const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';

export type StorageBackend = 'kv' | 'file' | 'memory';

// In-memory cache used as serverless fallback when fs is read-only & KV is not configured
const globalMem = globalThis as unknown as {
  __vl_mem_products?: Product[];
  __vl_mem_settings?: StoreSettings;
  __vl_mem_orders?: OrderRecord[];
};

export function hasKvConfigured(): boolean {
  return Boolean(KV_URL && KV_TOKEN);
}

async function kvGet<T>(key: string): Promise<T | null> {
  if (!hasKvConfigured()) return null;
  try {
    const res = await fetch(`${KV_URL}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${KV_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result: string | null };
    if (!data.result) return null;
    return JSON.parse(data.result) as T;
  } catch {
    return null;
  }
}

async function kvSet<T>(key: string, value: T): Promise<boolean> {
  if (!hasKvConfigured()) return false;
  try {
    const res = await fetch(`${KV_URL}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KV_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(value)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function readJsonWithFallback<T>(
  filePath: string,
  tmpName: string,
  kvKey: string,
  fallback: T,
  memGetter: () => T | undefined,
  memSetter: (val: T) => void
): Promise<T> {
  if (hasKvConfigured()) {
    const remote = await kvGet<T>(kvKey);
    if (remote !== null) {
      memSetter(remote);
      return remote;
    }
  }

  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as T;
    // Check if an in-memory / /tmp override exists from a read-only environment write
    const mem = memGetter();
    if (mem !== undefined) return mem;
    return parsed;
  } catch {
    const mem = memGetter();
    if (mem !== undefined) return mem;
    try {
      const tmpRaw = await fs.readFile(path.join(TMP_DIR, tmpName), 'utf-8');
      const parsed = JSON.parse(tmpRaw) as T;
      memSetter(parsed);
      return parsed;
    } catch {
      return fallback;
    }
  }
}

async function writeJsonWithFallback<T>(
  filePath: string,
  tmpName: string,
  kvKey: string,
  value: T,
  memSetter: (val: T) => void
): Promise<{ persisted: boolean; backend: StorageBackend; message?: string }> {
  memSetter(value);

  if (hasKvConfigured()) {
    const ok = await kvSet(kvKey, value);
    if (ok) {
      return { persisted: true, backend: 'kv' };
    }
  }

  try {
    await fs.writeFile(filePath, JSON.stringify(value, null, 2), 'utf-8');
    return { persisted: true, backend: 'file' };
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === 'EROFS' || error.code === 'EACCES') {
      try {
        await fs.mkdir(TMP_DIR, { recursive: true });
        await fs.writeFile(path.join(TMP_DIR, tmpName), JSON.stringify(value, null, 2), 'utf-8');
      } catch {
        // ignore /tmp error
      }
      return {
        persisted: false,
        backend: 'memory',
        message:
          'Saved for this active serverless instance. For permanent multi-device cloud persistence on Vercel, connect Vercel KV / Upstash Redis.',
      };
    }
    throw err;
  }
}

export async function readStoreProducts(): Promise<Product[]> {
  return readJsonWithFallback<Product[]>(
    PRODUCTS_FILE,
    'products.json',
    'vl:products',
    bundledProducts as Product[],
    () => globalMem.__vl_mem_products,
    (v) => {
      globalMem.__vl_mem_products = v;
    }
  );
}

export async function writeStoreProducts(products: Product[]) {
  return writeJsonWithFallback<Product[]>(
    PRODUCTS_FILE,
    'products.json',
    'vl:products',
    products,
    (v) => {
      globalMem.__vl_mem_products = v;
    }
  );
}

export async function readSettings(): Promise<StoreSettings> {
  return readJsonWithFallback<StoreSettings>(
    SETTINGS_FILE,
    'settings.json',
    'vl:settings',
    bundledSettings as StoreSettings,
    () => globalMem.__vl_mem_settings,
    (v) => {
      globalMem.__vl_mem_settings = v;
    }
  );
}

export async function writeSettings(settings: StoreSettings) {
  return writeJsonWithFallback<StoreSettings>(
    SETTINGS_FILE,
    'settings.json',
    'vl:settings',
    settings,
    (v) => {
      globalMem.__vl_mem_settings = v;
    }
  );
}

export async function readOrders(): Promise<OrderRecord[]> {
  return readJsonWithFallback<OrderRecord[]>(
    ORDERS_FILE,
    'orders.json',
    'vl:orders',
    bundledOrders as OrderRecord[],
    () => globalMem.__vl_mem_orders,
    (v) => {
      globalMem.__vl_mem_orders = v;
    }
  );
}

export async function writeOrders(orders: OrderRecord[]) {
  return writeJsonWithFallback<OrderRecord[]>(
    ORDERS_FILE,
    'orders.json',
    'vl:orders',
    orders,
    (v) => {
      globalMem.__vl_mem_orders = v;
    }
  );
}

export function getStorageMode(): StorageBackend {
  if (hasKvConfigured()) return 'kv';
  if (process.env.VERCEL === '1') return 'memory';
  return 'file';
}
