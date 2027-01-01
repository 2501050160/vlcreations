import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestAdminSession } from '@/lib/auth';
import { getStorageMode, readSettings, writeSettings } from '@/lib/store';

export const dynamic = 'force-dynamic';

const settingsSchema = z.object({
  publicPricesEnabled: z.boolean(),
});

export async function GET(req: NextRequest) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }
  const settings = await readSettings();
  return NextResponse.json({ settings, storageMode: getStorageMode() });
}

export async function PATCH(req: NextRequest) {
  const admin = getRequestAdminSession(req);
  if (!admin.authenticated) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid settings value' }, { status: 400 });
  }

  const next = {
    publicPricesEnabled: parsed.data.publicPricesEnabled,
    updatedAt: new Date().toISOString(),
  };
  const saved = await writeSettings(next);

  return NextResponse.json({
    settings: next,
    persisted: saved.persisted,
    storageMode: saved.backend,
    message: saved.message,
  });
}
