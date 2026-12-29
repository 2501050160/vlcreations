import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import type { CatalogStats, Product } from './types';

export const SESSION_COOKIE_NAME = 'vl_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const DEMO_USERNAME = process.env.DEMO_USER ?? '123';
const DEMO_PASSWORD = process.env.DEMO_PASS ?? '123';
const SESSION_SECRET =
  process.env.SESSION_SECRET ?? 'vl-creations-atelier-demo-secret-key-2026';

export interface SessionInfo {
  authenticated: boolean;
  username: string | null;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
}

export function verifyDemoCredentials(username: string, password: string): boolean {
  const userOk = safeEqual(username.trim(), DEMO_USERNAME);
  const passOk = safeEqual(password, DEMO_PASSWORD);
  return userOk && passOk;
}

export function createSessionToken(username: string): string {
  const payload = {
    u: username,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionInfo {
  if (!token) return { authenticated: false, username: null };
  const parts = token.split('.');
  if (parts.length !== 2) return { authenticated: false, username: null };
  const [payloadB64, sig] = parts;
  const expectedSig = signPayload(payloadB64);
  if (!safeEqual(sig, expectedSig)) return { authenticated: false, username: null };

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      u?: string;
      exp?: number;
    };
    if (!parsed.u || !parsed.exp) return { authenticated: false, username: null };
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return { authenticated: false, username: null };
    }
    return { authenticated: true, username: parsed.u };
  } catch {
    return { authenticated: false, username: null };
  }
}

export async function getServerSession(): Promise<SessionInfo> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getRequestSession(req: NextRequest): SessionInfo {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return req.url.startsWith('https://');
}

export function getSessionCookieOptions(req: NextRequest) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

/**
 * Strips all price, MRP, discount, and price-bearing filename fields
 * so unauthenticated visitors can never see prices via SSR or API.
 */
export function redactProduct(product: Product): Product {
  return {
    ...product,
    originalFile: '',
    price: null,
    mrp: null,
    discountAmount: null,
    discountPercent: null,
    pricePending: false,
  };
}

export function redactStats(stats: CatalogStats): CatalogStats {
  return {
    ...stats,
    pricedCount: 0,
    pendingPriceCount: 0,
    minPrice: 0,
    maxPrice: 0,
    avgDiscountPercent: 0,
    maxDiscountPercent: 0,
    priceTiers: [],
  };
}
